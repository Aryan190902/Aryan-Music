# Music service

ACE-Step 1.5 on a Modal GPU. The admin page at `/admin/music` calls the site's backend, and only the backend calls this service.

```
Admin page (React)  ->  backend /api/music (admin login)  ->  this service (API key)  ->  ACE-Step on a GPU
                        song details and edits in MongoDB      audio in a Modal Volume
```

This repository holds no model files. Modal downloads them on the first run and keeps them in a Volume.

## Set it up

You need a [Modal](https://modal.com) account with a payment method. Set a spend budget there first.

```sh
cd music-service
python3 -m venv .venv
.venv/bin/pip install modal "fastapi[standard]"
.venv/bin/modal setup
KEY=$(openssl rand -hex 24)
.venv/bin/modal secret create music-studio MUSIC_API_KEY="$KEY"
.venv/bin/modal deploy app.py
echo "$KEY"
```

Then add two variables where the backend is hosted, and restart it:

- `MUSIC_SERVICE_URL`: the `https://….modal.run` address that the deploy prints.
- `MUSIC_API_KEY`: the key printed by the last command.

The first deploy builds a large image, and the first song also downloads the model, so both are slow.

## Instruments for your own vocal

Upload or record 10 seconds to 5 minutes of singing and the model plays each instrument you pick to fit it (ACE-Step's "lego" task). One GPU job makes them in turn, rhythm first, and each new part hears your voice plus the parts already made. It uses `acestep-v15-xl-base`, which is larger than the model that splits songs: the first run downloads about 19 GB, and each run costs more. To use the smaller one, change `ARRANGER_MODEL` in `app.py`.

Give a tempo, and record to the click, for parts that keep time better. A key helps too.

After pulling a change to this folder, run `modal deploy app.py` again. Until then the site says the music service is out of date.

**Not yet tested on the real model.** ACE-Step's users report that this task drifts in time and can sound poor ([#117](https://github.com/ace-step/ACE-Step-1.5/issues/117), [#369](https://github.com/ace-step/ACE-Step-1.5/issues/369)), so don't expect studio quality.

## Cost

Modal bills the GPU (L4, about $0.74 an hour) while a container is up: starting, loading the model, working, and 30 seconds after its last job. The small web API is billed on CPU rates while it is awake. The Starter plan includes $30 of compute a month. Prices checked 30 Dec 2026 at [modal.com/pricing](https://modal.com/pricing).

## Licence

[ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) is MIT licensed, and its [model card](https://huggingface.co/ACE-Step/Ace-Step1.5) says generated music can be used commercially. The project asks you to check that a piece is original and to say that AI was involved.

## Good to know

- Songs use the `acestep-v15-turbo` model. Splitting uses `acestep-v15-base`, the only standard one that can do it.
- Songs can be up to 5 minutes. Nothing that long has been generated or split on the real model yet.
- Microphone recordings made in the editor are kept in the same Volume, and are deleted with their song. Cuts and moves never change the audio files.
- Splitting is done by the generating model, so a track is rebuilt from the song and the tracks may not add up to the original exactly.
- The optional ACE-Step language model is never loaded. Only your lyrics and the description go to the audio model.
- To upgrade ACE-Step, change `ACE_STEP_COMMIT` in `app.py` and check `engine.py` against its docs.
