"""The private web API. Only the site's backend calls it, with the shared key.

  POST   /jobs                        start a song
  POST   /jobs/{id}/tracks            split tracks out of a finished song
  GET    /jobs/{id}                   working, done or failed
  GET    /jobs/{id}/audio/{name}      name is "mix", a track name or a recording id
  PUT    /jobs/{id}/takes/{take}      store a microphone recording made in the editor
  DELETE /jobs/{id}/takes/{take}      remove one
  DELETE /jobs/{id}                   delete that job's audio
"""

import os
import re
import secrets
import threading
from glob import glob

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

# The track names ACE-Step knows.
TRACKS = ("vocals", "backing_vocals", "drums", "percussion", "bass", "guitar",
          "keyboard", "strings", "synth", "brass", "woodwinds", "fx")
JOB_ID = re.compile(r"fc-[A-Za-z0-9]+")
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

    @api.get("/jobs/{job_id}")
    def job_status(job_id: str) -> dict:
        # The files outlast Modal's record of the call, so look for them first.
        if finished(check(job_id)):
            return {"status": "done", "error": None}
        status, error = jobs.state(job_id)
        if status == "done":  # it finished between the two looks
            status = "done" if finished(job_id) else "working"
        return {"status": status, "error": error}

    @api.get("/jobs/{job_id}/audio/{name}")
    def audio(job_id: str, name: str) -> Response:
        take = TAKE_ID.fullmatch(name)
        if not take and name != "mix" and name not in TRACKS:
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
