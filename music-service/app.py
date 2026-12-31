"""ACE-Step 1.5 on Modal, behind a small private API that the site's backend calls.

No model files live in this repository. They are downloaded once, on Modal, into a Volume.
Deploy from this folder with:  modal deploy app.py   (setup steps are in README.md)

The GPU is used by two workers that only run while there is a job:
  Generator  turns lyrics and a description into a song (the fast "turbo" model)
  Splitter   pulls single instrument tracks out of a song (only ACE-Step's "base" models can)
  Arranger   plays a backing track to fit your own vocal, using the larger "XL" base model
The web API runs on a CPU and never loads a model.
"""

import os

import modal

# The ACE-Step version this code was written against.
ACE_STEP_COMMIT = "2e59c9d00d62c86ddb3d3b779203a20663f001f7"
ACE_DIR = "/opt/ace-step"
# The model that makes the backing for a vocal. XL sounds better than "acestep-v15-base", and each run
# takes longer and costs more. Change this line to go back.
ARRANGER_MODEL = "acestep-v15-xl-base"

app = modal.App("aryan-music-studio")
models = modal.Volume.from_name("ace-step-models", create_if_missing=True)
songs = modal.Volume.from_name("aryan-music-songs", create_if_missing=True)

gpu_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "ffmpeg", "libsndfile1", "build-essential")
    .pip_install("uv")
    .run_commands(
        f"git clone https://github.com/ace-step/ACE-Step-1.5 {ACE_DIR}",
        f"cd {ACE_DIR} && git checkout {ACE_STEP_COMMIT}",
        # Install exactly what ACE-Step's own lock file lists.
        f"cd {ACE_DIR} && uv export --frozen --no-dev --no-emit-project --no-hashes -o /tmp/requirements.txt",
        f"cd {ACE_DIR} && uv pip install --system -r /tmp/requirements.txt"
        " --extra-index-url https://download.pytorch.org/whl/cu128 --index-strategy unsafe-best-match",
        f"cd {ACE_DIR} && uv pip install --system --no-deps -e .",
    )
    .env({"ACESTEP_PROJECT_ROOT": ACE_DIR, "ACESTEP_CHECKPOINTS_DIR": "/models", "TOKENIZERS_PARALLELISM": "false"})
    .add_local_python_source("engine")
)

web_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")  # to convert uploaded vocals
    .pip_install("fastapi[standard]>=0.115")
    .add_local_python_source("api")
)

GPU_SETTINGS = dict(
    image=gpu_image,
    gpu=["L4", "A10"],
    volumes={"/models": models, "/songs": songs},
    max_containers=1,  # one job at a time, which also caps what it can cost
    scaledown_window=30,  # seconds the GPU stays up, and billed, after its last job
    timeout=1800,
)


@app.cls(**GPU_SETTINGS)
class Generator:
    @modal.enter()
    def load(self):
        from engine import load_model

        self.model = load_model("acestep-v15-turbo")
        models.commit()  # keep the download for next time

    @modal.method()
    def generate(self, request: dict):
        from engine import generate

        job_id = modal.current_function_call_id()
        generate(self.model, request, f"/songs/{job_id}.mix.mp3")
        open(f"/songs/{job_id}.done", "w").close()
        songs.commit()


@app.cls(**GPU_SETTINGS)
class Splitter:
    @modal.enter()
    def load(self):
        from engine import load_model

        self.model = load_model("acestep-v15-base")
        models.commit()

    @modal.method()
    def split(self, source_id: str, tracks: list[str]):
        from engine import extract

        songs.reload()
        job_id = modal.current_function_call_id()
        source = f"/songs/{source_id}.backing.mp3"  # a backing made for a vocal
        if not os.path.exists(source):
            source = f"/songs/{source_id}.mix.mp3"
        for track in tracks:
            extract(self.model, source, track, f"/songs/{job_id}.{track}.mp3")
            songs.commit()
        open(f"/songs/{job_id}.done", "w").close()
        songs.commit()


@app.cls(**GPU_SETTINGS)
class Arranger:
    @modal.enter()
    def load(self):
        from engine import load_model

        self.model = load_model(ARRANGER_MODEL)
        models.commit()

    @modal.method()
    def backing(self, source_id: str, tracks: list[str], caption: str, bpm: int | None, key: str):
        from engine import backing

        songs.reload()
        vocal = f"/songs/{source_id}.vocal.flac"
        if not os.path.exists(vocal):
            vocal = f"/songs/{source_id}.mix.mp3"  # uploaded before the lossless copy was kept
        job_id = modal.current_function_call_id()
        backing(self.model, vocal, tracks, caption, bpm, key, f"/songs/{job_id}.backing.mp3")
        open(f"/songs/{job_id}.done", "w").close()
        songs.commit()


@app.function(
    image=web_image,
    volumes={"/songs": songs},
    secrets=[modal.Secret.from_name("music-studio")],  # holds MUSIC_API_KEY
    max_containers=1,
)
@modal.concurrent(max_inputs=20)
@modal.asgi_app()
def web():
    from api import create_api

    return create_api(ModalJobs(), "/songs")


class ModalJobs:
    """What the web API needs from Modal."""

    def generate(self, request: dict) -> str:
        return Generator().generate.spawn(request).object_id

    def split(self, source_id: str, tracks: list[str]) -> str:
        return Splitter().split.spawn(source_id, tracks).object_id

    def backing(self, source_id: str, tracks: list[str], caption: str, bpm: int | None, key: str) -> str:
        return Arranger().backing.spawn(source_id, tracks, caption, bpm, key).object_id

    def state(self, job_id: str) -> tuple[str, str | None]:
        try:
            modal.FunctionCall.from_id(job_id).get(timeout=0)
            return "done", None
        except TimeoutError:  # still queued or running
            return "working", None
        except Exception as error:
            return "failed", f"{type(error).__name__}: {error}"[:300]

    def refresh(self) -> None:
        songs.reload()

    def save(self) -> None:
        songs.commit()
