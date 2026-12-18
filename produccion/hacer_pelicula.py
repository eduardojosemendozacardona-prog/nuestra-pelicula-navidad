#!/usr/bin/env python3
"""
Ensamblador automático 2.5D (Ken Burns + Crossfade + Audio Ducking) para Nuestra Película.
Convierte una carpeta de imágenes HD (16:9) + narracion.mp3 + musica.mp3 en un MP4 Full HD.

Uso rápido:
    python3 hacer_pelicula.py --imagenes ./escenas --voz ./narracion.mp3 --musica ./musica.mp3 --salida ./pelicula_final.mp4

Requisitos:
    - Python 3.9+
    - FFmpeg instalado en el sistema (en Windows: winget install Gyan.FFmpeg)
"""

import argparse
import glob
import os
import subprocess
import sys


def get_audio_duration(path: str) -> float:
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        path,
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return float(out)


def build_movie(images_dir: str, voice_path: str, music_path: str | None, output_path: str, fps: int = 30):
    images = sorted(
        p for p in (
            glob.glob(os.path.join(images_dir, "*.jpg"))
            + glob.glob(os.path.join(images_dir, "*.jpeg"))
            + glob.glob(os.path.join(images_dir, "*.png"))
            + glob.glob(os.path.join(images_dir, "*.webp"))
        )
    )
    if not images:
        sys.exit(f"No se encontraron imágenes en {images_dir}")
    if not os.path.exists(voice_path):
        sys.exit(f"No se encontró el archivo de voz: {voice_path}")

    total_dur = get_audio_duration(voice_path) + 2.0  # +2s de respiro al final
    n = len(images)
    fade = 0.8
    # Cada clip dura (total_dur + fade*(n-1)) / n para que con xfade cuadre exacto
    clip_dur = (total_dur + fade * (n - 1)) / n
    frames = max(int(clip_dur * fps), fps * 2)

    print(f"Escenas: {n} | Duración audio: {total_dur - 2.0:.1f}s | Clip c/u: {clip_dur:.2f}s")

    inputs = []
    filter_parts = []
    for i, img in enumerate(images):
        inputs += ["-loop", "1", "-t", f"{clip_dur:.3f}", "-i", img]
        # Alternar zoom-in suave y zoom-out suave para ritmo cinematográfico
        if i % 2 == 0:
            zp = f"zoompan=z='min(zoom+0.0008,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps={fps}"
        else:
            zp = f"zoompan=z='if(lte(zoom,1.0),1.10,max(1.001,zoom-0.0008))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps={fps}"
        filter_parts.append(
            f"[{i}:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,{zp},format=yuv420p[v{i}]"
        )

    # Crossfades encadenados
    prev = "[v0]"
    offset = clip_dur - fade
    for i in range(1, n):
        out_label = f"[x{i}]" if i < n - 1 else "[vout]"
        filter_parts.append(
            f"{prev}[v{i}]xfade=transition=fade:duration={fade:.2f}:offset={offset:.3f}{out_label}"
        )
        prev = out_label
        offset += clip_dur - fade

    # Audio mix
    voice_idx = n
    inputs += ["-i", voice_path]
    if music_path and os.path.exists(music_path):
        music_idx = n + 1
        inputs += ["-stream_loop", "-1", "-i", music_path]
        filter_parts.append(
            f"[{music_idx}:a]volume=0.14,afade=t=out:st={max(0, total_dur - 3):.2f}:d=3[mus]"
        )
        filter_parts.append(
            f"[{voice_idx}:a]apad=pad_dur=2,volume=1.0[vox]"
        )
        filter_parts.append(
            "[vox][mus]amix=inputs=2:duration=first:dropout_transition=2[aout]"
        )
    else:
        filter_parts.append(f"[{voice_idx}:a]apad=pad_dur=2[aout]")

    filter_complex = ";".join(filter_parts)
    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[vout]" if n > 1 else "[v0]",
        "-map", "[aout]",
        "-t", f"{total_dur:.2f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        output_path,
    ]
    print("Renderizando película Full HD...")
    subprocess.run(cmd, check=True)
    print(f"¡Listo! Película guardada en: {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--imagenes", required=True, help="Carpeta con escenas 16:9 numeradas (01.jpg, 02.jpg...)")
    parser.add_argument("--voz", required=True, help="Archivo MP3/WAV de narración")
    parser.add_argument("--musica", default=None, help="Archivo MP3 opcional de música de fondo")
    parser.add_argument("--salida", default="pelicula_final.mp4", help="Ruta del video final")
    args = parser.parse_args()
    build_movie(args.imagenes, args.voz, args.musica, args.salida)
