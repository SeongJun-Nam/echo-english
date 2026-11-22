// 이 PC(127.0.0.1)에서만 쓰는 그림 생성 작업자. generate-daily-art.mjs가 켜고 끈다. 배포하지 않는다.
export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("ok");
    const { prompt, width = 768, height = 512, seed = 7 } = await request.json();
    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));
    form.append("seed", String(seed));
    const packed = new Response(form);
    try {
      const result = await env.AI.run("@cf/black-forest-labs/flux-2-klein-4b", { multipart: { body: packed.body, contentType: packed.headers.get("content-type") } });
      return Response.json({ image: result.image });
    } catch (error) {
      return Response.json({ error: String(error?.message || error) }, { status: 502 });
    }
  }
};
