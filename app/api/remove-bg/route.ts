// app/api/remove-bg/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get('image_file');

    if (!imageFile) {
      return NextResponse.json({ error: 'Tidak ada gambar yang diunggah' }, { status: 400 });
    }

    // Mengambil API Key dari environment variable (.env.local / pengaturan Vercel)
    const apiKey = process.env.CLIPDROP_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'API Key belum dikonfigurasi di server' }, { status: 500 });
    }

    // Teruskan FormData ke ClipDrop API
    const clipdropResponse = await fetch('https://clipdrop-api.co/remove-background/v1', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
      },
      body: formData,
    });

    if (!clipdropResponse.ok) {
      const errorText = await clipdropResponse.text();
      return NextResponse.json({ error: `ClipDrop Error: ${errorText}` }, { status: clipdropResponse.status });
    }

    // Ambil hasil gambar dalam bentuk Buffer dan kirim kembali ke Frontend
    const arrayBuffer = await clipdropResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': 'attachment; filename="tanpa-latar.png"',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}