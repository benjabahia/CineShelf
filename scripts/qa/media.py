"""Lê a tela e separa o som dos Reels de teste, imitando o que MediaText.swift faz no iPhone.
A leitura usa o OCR do Windows (o iPhone usa o Vision), então os textos não são idênticos aos do aparelho.
Uso: python scripts/qa/media.py [parte] [partes]"""
import asyncio, glob, os, sys, wave
import av, numpy as np
from PIL import Image
from winrt.windows.globalization import Language
from winrt.windows.graphics.imaging import BitmapPixelFormat, SoftwareBitmap
from winrt.windows.media.ocr import OcrEngine
from winrt.windows.storage.streams import DataWriter

engine = OcrEngine.try_create_from_language(Language('pt-BR'))
LIMIT, SIZE = 40, 1280

def shrink(img, size):
    r = min(1, size / max(img.size)); return img.resize((max(1, int(img.width * r)), max(1, int(img.height * r))), Image.LANCZOS)

async def lines(img):
    img = shrink(img, SIZE).convert('RGBA')
    w = DataWriter(); w.write_bytes(np.asarray(img)[:, :, [2, 1, 0, 3]].tobytes())
    bmp = SoftwareBitmap.create_copy_from_buffer(w.detach_buffer(), BitmapPixelFormat.BGRA8, img.width, img.height)
    return [l.text.strip() for l in (await engine.recognize_async(bmp)).lines if l.text.strip()]

def signature(img): return np.asarray(img.convert('L').resize((16, 16), Image.BILINEAR), dtype=int)

async def video(path):
    with av.open(path) as f:
        s = f.streams.video[0]; s.thread_type = 'AUTO'
        seconds = float(f.duration / 1e6)
        n = max(1, min(LIMIT * 3, int(seconds / 0.7)))
        wanted = [seconds * (i + 0.5) / n for i in range(n)]
        kept, last, k = [], None, 0
        for frame in f.decode(s):
            if k >= n: break
            if frame.time is None or frame.time < wanted[k]: continue
            while k < n and wanted[k] <= frame.time: k += 1
            img = frame.to_image(); sig = signature(img)
            if last is not None and np.abs(sig - last).mean() < 3: continue
            last = sig; kept.append(shrink(img, SIZE))
    if len(kept) > LIMIT: kept = [kept[int((i + 0.5) * len(kept) / LIMIT)] for i in range(LIMIT)]
    out = []
    for i, img in enumerate(kept):
        if i: out.append('\f')
        out += await lines(img)
    return out

def audio(path, target):
    with av.open(path) as f:
        if not f.streams.audio: return
        r = av.AudioResampler('s16', 'mono', 16000); pcm = b''
        for frame in f.decode(f.streams.audio[0]):
            if frame.time and frame.time > 180: break
            for x in r.resample(frame): pcm += x.to_ndarray().tobytes()
    with wave.open(target, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(pcm[:180 * 32000])

async def main():
    part, parts = (int(x) for x in (sys.argv[1:3] or (0, 1)))
    files = sorted(glob.glob('qa-local/reels/*.mp4') + glob.glob('qa-local/reels/*.jpg'))[part::parts]
    for p in files:
        base = p[:-4]
        try:
            if not os.path.exists(base + '.ocr.txt'):
                text = '\n'.join(await (video(p) if p.endswith('mp4') else lines(Image.open(p))))
                open(base + '.ocr.txt', 'w', encoding='utf8', newline='\n').write(text)
            if p.endswith('mp4') and not os.path.exists(base + '.wav'): audio(p, base + '.wav')
        except Exception as e: print(os.path.basename(p), 'erro', e, flush=True)
    print('parte', part, len(files), 'arquivos')
asyncio.run(main())
