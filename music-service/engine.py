"""Every call into ACE-Step is in this file."""

import os
import shutil
import subprocess
import tempfile
from glob import glob

ACE_DIR = os.environ.get("ACESTEP_PROJECT_ROOT", "/opt/ace-step")


def load_model(name: str):
    from acestep.handler import AceStepHandler

    handler = AceStepHandler()
    status, ready = handler.initialize_service(project_root=ACE_DIR, config_path=name, device="cuda")
    if not ready:
        raise RuntimeError(f"ACE-Step could not load {name}: {status}")
    return handler


def _run(handler, params: dict, target: str, audio_format: str = "mp3") -> None:
    from acestep.inference import GenerationConfig, GenerationParams, generate_music
    from acestep.llm_inference import LLMHandler

    with tempfile.TemporaryDirectory() as folder:
        # The language-model handler is passed but never initialised: only the audio model runs.
        result = generate_music(
            handler,
            LLMHandler(),
            GenerationParams(thinking=False, **params),
            GenerationConfig(batch_size=1, audio_format=audio_format, use_random_seed=True),
            save_dir=folder,
        )
        if not result.success or not result.audios or not result.audios[0]["path"]:
            raise RuntimeError(result.error or "ACE-Step returned no audio")
        shutil.move(result.audios[0]["path"], target)


def generate(handler, request: dict, target: str) -> None:
    """request: caption, lyrics, instrumental, language, seconds (already checked by the API)."""
    instrumental = request["instrumental"]
    _run(
        handler,
        dict(
            task_type="text2music",
            caption=request["caption"],
            lyrics="[Instrumental]" if instrumental else request["lyrics"],
            instrumental=instrumental,
            vocal_language=request["language"],
            duration=float(request["seconds"]),
            inference_steps=8,
            shift=3.0,  # recommended for the turbo model
        ),
        target,
    )


def extract(handler, source: str, track: str, target: str) -> None:
    _run(
        handler,
        dict(
            task_type="extract",
            src_audio=source,
            instruction=f"Extract the {track.upper()} track from the audio:",
            inference_steps=50,
            guidance_scale=7.0,
        ),
        target,
    )


def mix_down(paths: list[str], target: str) -> None:
    """Adds recordings together, so a new part can hear everything that is already there."""
    import numpy
    import soundfile

    mixed, rate = soundfile.read(paths[0], dtype="float32", always_2d=True)
    for path in paths[1:]:
        part, part_rate = soundfile.read(path, dtype="float32", always_2d=True)
        if part_rate != rate:
            raise RuntimeError("The parts don't share a sample rate")
        length = min(len(part), len(mixed))  # the first path, the vocal, sets the length
        mixed[:length] += part[:length]
    peak = float(numpy.abs(mixed).max())
    if peak > 0:
        mixed *= 0.89 / peak
    soundfile.write(target, mixed, rate)


def layer(handler, source: str, track: str, caption: str, bpm: int | None, key: str, target: str) -> None:
    """Plays a new part to fit the source audio (ACE-Step's "lego" task, base models only).
    Writes FLAC."""
    _run(
        handler,
        dict(
            task_type="lego",
            src_audio=source,
            instruction=f"Generate the {track.upper()} track based on the audio context:",
            caption=caption,
            lyrics="[Instrumental]",  # no second singer
            bpm=bpm,
            keyscale=key,
            inference_steps=50,
            guidance_scale=7.0,
            shift=3.0,  # ACE-Step's own app uses this for base models
            normalization_db=-6.0,  # leave the voice on top; the default puts every part at full level
        ),
        target,
        "flac",
    )


def to_mp3(source: str, target: str) -> None:
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", source, "-b:a", "256k", target], check=True)


def arrange(handler, folder: str, source_id: str, job_id: str, layers: list[dict], bpm, key, reload, commit) -> None:
    """Makes each part in turn, so that every one hears the voice and the parts made before it."""
    made, problem = 0, None
    for part in layers:
        reload()
        vocal = os.path.join(folder, f"{source_id}.vocal.flac")
        if not os.path.exists(vocal):
            vocal = os.path.join(folder, f"{source_id}.mix.mp3")  # uploaded before the lossless copy was kept
        if not os.path.exists(vocal):
            return  # the song was deleted while we worked
        name = part["name"]
        others = [path for path in sorted(glob(os.path.join(folder, f"{source_id}.part.*.flac")))
                  if not path.endswith(f".part.{name}.flac")]
        try:
            with tempfile.TemporaryDirectory() as work:
                context, output = os.path.join(work, "context.wav"), os.path.join(work, "part.flac")
                mix_down([vocal, *others], context)
                layer(handler, context, part["track"], part["caption"], bpm, key, output)
                to_mp3(output, os.path.join(folder, f"{job_id}.{name}.mp3"))
                shutil.copyfile(output, os.path.join(folder, f"{source_id}.part.{name}.flac"))
            commit()  # the site shows each part as soon as it is here
            made += 1
        except Exception as error:  # one bad part shouldn't lose the rest
            print(f"{name} failed: {error}")
            problem = error
    if not made and problem:
        raise problem
    open(os.path.join(folder, f"{job_id}.done"), "w").close()
    commit()
