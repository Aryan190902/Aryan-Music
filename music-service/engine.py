"""Every call into ACE-Step is in this file."""

import os
import shutil
import tempfile

ACE_DIR = os.environ.get("ACESTEP_PROJECT_ROOT", "/opt/ace-step")


def load_model(name: str):
    from acestep.handler import AceStepHandler

    handler = AceStepHandler()
    status, ready = handler.initialize_service(project_root=ACE_DIR, config_path=name, device="cuda")
    if not ready:
        raise RuntimeError(f"ACE-Step could not load {name}: {status}")
    return handler


def _run(handler, params: dict, target: str) -> None:
    from acestep.inference import GenerationConfig, GenerationParams, generate_music
    from acestep.llm_inference import LLMHandler

    with tempfile.TemporaryDirectory() as folder:
        # The language-model handler is passed but never initialised: only the audio model runs.
        result = generate_music(
            handler,
            LLMHandler(),
            GenerationParams(thinking=False, **params),
            GenerationConfig(batch_size=1, audio_format="mp3", use_random_seed=True),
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


def backing(handler, source: str, tracks: list[str], caption: str, bpm: int | None, key: str, target: str) -> None:
    """Plays a whole accompaniment to a vocal in one run (ACE-Step's "complete" task, base
    models only), so the instruments are made together."""
    _run(
        handler,
        dict(
            task_type="complete",
            src_audio=source,
            instruction=f"Complete the input track with {' | '.join(t.upper() for t in tracks)}:",
            caption=caption,
            lyrics="[Instrumental]",  # no second singer
            bpm=bpm,
            keyscale=key,
            inference_steps=50,
            guidance_scale=7.0,
            shift=3.0,  # ACE-Step's own app uses this for base models
            normalization_db=-6.0,  # leave the voice on top
        ),
        target,
    )
