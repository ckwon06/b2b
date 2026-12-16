"""
Runs yt-audio-api (github.com/alperensumeroglu/yt-audio-api) for b2b's YouTube download button.

The API is cloned outside this repo (see README). This launcher:
- runs it on port 5055, since macOS uses port 5000 for AirPlay;
- adapts its send_from_directory(filename=...) call to current Flask, which renamed it to path;
- serves and cleans up the MP3 that yt-dlp actually wrote, which can end in .mp3.mp3.
"""

import os
import sys
import threading
from pathlib import Path

import flask

API_DIR = Path(os.environ.get("YT_AUDIO_API_DIR", Path.home() / "b2b-tools" / "yt-audio-api"))
PORT = 5055

sys.path.insert(0, str(API_DIR))
os.chdir(API_DIR)  # its cleanup deletes files by a path relative to its own folder

import access_manager  # noqa: E402
import main  # noqa: E402


def send_audio(directory, filename, **options):
    if not (Path(directory) / filename).exists() and (Path(directory) / f"{filename}.mp3").exists():
        filename = f"{filename}.mp3"
    return flask.send_from_directory(directory, filename, **options)


delete_expired_files = access_manager.delete_expired_files


def delete_expired_audio(files):
    delete_expired_files(files + [f"{file}.mp3" for file in files])


main.send_from_directory = send_audio
access_manager.delete_expired_files = delete_expired_audio
Path(main.ABS_DOWNLOADS_PATH).mkdir(exist_ok=True)

if __name__ == "__main__":
    threading.Thread(target=access_manager.manage_tokens, daemon=True).start()
    main.app.run(host="127.0.0.1", port=PORT)
