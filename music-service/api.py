"""The private web API. Only the site's backend calls it, with the shared key.

  POST   /jobs                        start a song
  POST   /jobs/{id}/tracks            split tracks out of a finished song
  GET    /jobs/{id}                   working, done or failed
  GET    /jobs/{id}/audio/{name}      name is "mix", a track name or a recording id
  POST   /vocals                      store your own singing as a new song (converted to MP3)
  POST   /jobs/{id}/layers            play instruments to fit that song, one after another
  PUT    /jobs/{id}/takes/{take}      store a microphone recording made in the editor
  DELETE /jobs/{id}/takes/{take}      remove one
  DELETE /jobs/{id}                   delete that job's audio
"""

import os
import re
import secrets
import shutil
import subprocess
import tempfile
import threading
import uuid
from glob import glob

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

# The track names ACE-Step knows.
TRACKS = ("vocals", "backing_vocals", "drums", "percussion", "bass", "guitar",
          "keyboard", "strings", "synth", "brass", "woodwinds", "fx")
# The instruments that can be played to a vocal, and the ACE-Step track each one comes under.
# The order is the order they are made in: rhythm first, so that everything later can hear a beat.
INSTRUMENTS = {
    "drums": "drums", "tabla": "percussion", "dholak": "percussion", "bass_guitar": "bass",
    "acoustic_guitar": "guitar", "electric_guitar": "guitar", "piano": "keyboard", "harmonium": "keyboard",
    "synth": "synth", "strings": "strings", "violin": "strings", "sitar": "strings",
    "flute": "woodwinds", "saxophone": "woodwinds",
}
# "fc-" is a Modal call; "vc-" is an uploaded vocal.
JOB_ID = re.compile(r"(fc|vc)-[A-Za-z0-9]+")
MAX_VOCAL = 60 * 1024 * 1024
VOCAL_SECONDS = (10, 300)
TAKE_ID = re.compile(r"take-[a-z0-9]{4,20}")
# What browsers record, and the file ending used to remember it.
RECORDINGS = {"audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav"}
MAX_RECORDING = 30 * 1024 * 1024


class SongRequest(BaseModel):
    caption: str = Field(min_length=1, max_length=512)
    lyrics: str = Field(default="", max_length=4096)
    instrumental: bool = False
    language: str = Field(default="unknown", pattern=r"^([a-z]{2,3}|unknown)$")
    seconds: int = Field(default=60, ge=10, le=300)


class TrackRequest(BaseModel):
    tracks: list[str] = Field(min_length=1, max_length=len(TRACKS))


class Layer(BaseModel):
    name: str
    caption: str = Field(min_length=1, max_length=512)


class LayersRequest(BaseModel):
    layers: list[Layer] = Field(min_length=1, max_length=len(INSTRUMENTS))
    bpm: int | None = Field(default=None, ge=40, le=240)
    key: str = Field(default="", pattern=r"^([A-G]#? (major|minor))?$")


def audio_format(data: bytes) -> str | None:
    """What the upload really is, from its first bytes. ffmpeg is then told exactly that, so a
    file that is really a playlist can't make it open other files or addresses."""
    if data[:4] == b"\x1aE\xdf\xa3":
        return "matroska"  # WebM, which most browsers record
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if data[4:8] == b"ftyp":
        return "mov"  # MP4 and M4A
    if data[:4] == b"fLaC":
        return "flac"
    if len(data) > 1 and data[0] == 0xFF and data[1] & 0xF6 == 0xF0:
        return "aac"
    if data[:3] == b"ID3" or (len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0):
        return "mp3"
    return None


def ffmpeg(*arguments: str) -> str:
    """Runs ffmpeg and returns what it reported."""
    run = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", *arguments], check=True, capture_output=True, timeout=120)
    return run.stderr.decode(errors="replace")


def prepare_vocal(source: str, kind: str, playback: str, model_input: str) -> float:
    """Writes the MP3 the site plays and the lossless copy the model hears, both brought up to
    the same level. Returns the length in seconds."""
    try:
        decoded = f"{model_input}.raw.wav"
        report = ffmpeg(
            "-f", kind, "-i", source, "-map", "0:a:0", "-t", str(VOCAL_SECONDS[1] + 1),
            "-af", "volumedetect", "-ac", "2", "-ar", "48000", decoded,
        )
        peak = re.search(r"max_volume: (-?[\d.]+) dB", report)
        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", decoded],
            check=True, capture_output=True, timeout=30,
        )
        seconds = float(probe.stdout)
        if not peak or float(peak.group(1)) < -60:
            raise HTTPException(422, "That recording is silent. Check your microphone.")
        # A phone or a raw microphone records quietly, and a quiet voice is easy for the model to miss.
        gain = f"volume={min(-1 - float(peak.group(1)), 30):.1f}dB"
        ffmpeg("-i", decoded, "-af", gain, "-b:a", "256k", playback)
        ffmpeg("-i", decoded, "-af", gain, model_input)
        return seconds
    except (subprocess.SubprocessError, ValueError):
        raise HTTPException(422, "That file couldn't be read as audio")


def create_api(jobs, folder: str) -> FastAPI:
    key = os.environ.get("MUSIC_API_KEY", "")
    if len(key) < 16:
        raise RuntimeError("Set MUSIC_API_KEY to 16 characters or more.")

    def require_key(x_api_key: str = Header(default="")) -> None:
        if not secrets.compare_digest(x_api_key.encode(), key.encode()):
            raise HTTPException(401, "Wrong or missing API key")

    api = FastAPI(dependencies=[Depends(require_key)], docs_url=None, redoc_url=None, openapi_url=None)

    def check(job_id: str) -> str:
        if not JOB_ID.fullmatch(job_id):
            raise HTTPException(404, "No such job")
        return job_id

    # A Modal Volume can't be reloaded while one of its files is open, and requests run
    # side by side, so every look at the folder takes this lock and reads whole files.
    files = threading.Lock()

    def finished(job_id: str) -> bool:
        with files:
            jobs.refresh()
            return os.path.exists(os.path.join(folder, f"{job_id}.done"))

    @api.post("/jobs", status_code=202)
    def start_song(request: SongRequest) -> dict:
        if not request.instrumental and not request.lyrics.strip():
            raise HTTPException(422, "Add lyrics, or choose instrumental")
        return {"id": jobs.generate(request.model_dump())}

    @api.post("/jobs/{job_id}/tracks", status_code=202)
    def start_tracks(job_id: str, request: TrackRequest) -> dict:
        if not set(request.tracks) <= set(TRACKS):
            raise HTTPException(422, "Unknown track name")
        if not finished(check(job_id)):
            raise HTTPException(409, "That song is not ready")
        return {"id": jobs.split(job_id, list(dict.fromkeys(request.tracks)))}

    def parts(job_id: str) -> list[str]:
        """The tracks of a job that can already be played."""
        with files:
            jobs.refresh()
            found = glob(os.path.join(folder, f"{job_id}.*.mp3"))
        return sorted(name for path in found if (name := path.split(".")[-2]) != "mix")

    @api.get("/jobs/{job_id}")
    def job_status(job_id: str) -> dict:
        # The files outlast Modal's record of the call, so look for them first.
        status, error = "done", None
        if not finished(check(job_id)):
            status, error = jobs.state(job_id)
            if status == "done":  # it finished between the two looks
                status = "done" if finished(job_id) else "working"
        return {"status": status, "error": error, "ready": parts(job_id)}

    @api.get("/jobs/{job_id}/audio/{name}")
    def audio(job_id: str, name: str) -> Response:
        take = TAKE_ID.fullmatch(name)
        if not take and name != "mix" and name not in TRACKS and name not in INSTRUMENTS:
            raise HTTPException(404, "No such track")
        check(job_id)
        with files:
            jobs.refresh()
            for kind, ending in RECORDINGS.items() if take else [("audio/mpeg", "mp3")]:
                path = os.path.join(folder, f"{job_id}.{name}.{ending}")
                if os.path.exists(path):
                    with open(path, "rb") as song:
                        return Response(song.read(), media_type=kind)
        raise HTTPException(404, "Not ready")

    def store_vocal(data: bytes) -> dict:
        kind = audio_format(data)
        if not kind:
            raise HTTPException(422, "That file couldn't be read as audio")
        job_id = f"vc-{uuid.uuid4().hex}"
        with tempfile.TemporaryDirectory() as work:  # outside the Volume, so reloads aren't blocked
            source, playback, model_input = (os.path.join(work, name) for name in ("upload", "vocal.mp3", "vocal.flac"))
            with open(source, "wb") as upload:
                upload.write(data)
            seconds = prepare_vocal(source, kind, playback, model_input)
            if seconds < VOCAL_SECONDS[0]:
                raise HTTPException(422, "Sing for at least 10 seconds")
            if seconds > VOCAL_SECONDS[1] + 0.5:
                raise HTTPException(422, "That is longer than 5 minutes")
            with files:
                shutil.move(playback, os.path.join(folder, f"{job_id}.mix.mp3"))
                shutil.move(model_input, os.path.join(folder, f"{job_id}.vocal.flac"))
                open(os.path.join(folder, f"{job_id}.done"), "w").close()
                jobs.save()
        return {"id": job_id, "seconds": round(seconds)}

    @api.post("/vocals", status_code=201)
    async def upload_vocal(request: Request) -> dict:
        data = bytearray()
        async for chunk in request.stream():
            data += chunk
            if len(data) > MAX_VOCAL:
                raise HTTPException(413, "That file is too big")
        return await run_in_threadpool(store_vocal, bytes(data))

    @api.post("/jobs/{job_id}/layers", status_code=202)
    def start_layers(job_id: str, request: LayersRequest) -> dict:
        wanted = {layer.name: layer.caption for layer in request.layers}
        if not set(wanted) <= set(INSTRUMENTS):
            raise HTTPException(422, "Unknown instrument")
        if not finished(check(job_id)):
            raise HTTPException(409, "That song is not ready")
        layers = [{"name": name, "track": track, "caption": wanted[name]}
                  for name, track in INSTRUMENTS.items() if name in wanted]
        return {"id": jobs.layers(job_id, layers, request.bpm, request.key)}

    def check_take(job_id: str, take_id: str) -> None:
        check(job_id)
        if not TAKE_ID.fullmatch(take_id):
            raise HTTPException(404, "No such recording")

    def store(job_id: str, take_id: str, ending: str, data: bytes) -> None:
        if not finished(job_id):
            raise HTTPException(409, "That song is not ready")
        with files:
            with open(os.path.join(folder, f"{job_id}.{take_id}.{ending}"), "wb") as take:
                take.write(data)
            jobs.save()

    @api.put("/jobs/{job_id}/takes/{take_id}", status_code=204)
    async def save_take(job_id: str, take_id: str, request: Request) -> None:
        check_take(job_id, take_id)
        ending = RECORDINGS.get(request.headers.get("content-type", "").split(";")[0].strip())
        if not ending:
            raise HTTPException(415, "Unsupported recording format")
        data = bytearray()
        async for chunk in request.stream():
            data += chunk
            if len(data) > MAX_RECORDING:
                raise HTTPException(413, "That recording is too big")
        await run_in_threadpool(store, job_id, take_id, ending, bytes(data))

    @api.delete("/jobs/{job_id}/takes/{take_id}", status_code=204)
    def delete_take(job_id: str, take_id: str) -> None:
        check_take(job_id, take_id)
        with files:
            jobs.refresh()
            for path in glob(os.path.join(folder, f"{job_id}.{take_id}.*")):
                os.remove(path)
            jobs.save()

    @api.delete("/jobs/{job_id}", status_code=204)
    def delete(job_id: str) -> None:
        check(job_id)
        with files:
            jobs.refresh()
            for path in glob(os.path.join(folder, f"{job_id}.*")):
                os.remove(path)
            jobs.save()

    return api
