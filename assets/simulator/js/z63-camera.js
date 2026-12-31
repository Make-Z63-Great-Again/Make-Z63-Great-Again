function createCamera(onChange = () => {}) {
  const photos = [];
  let index = -1, serial = 0, session = null, message = "摄像头未开启";

  function notify(text, reason = "state") {
    message = text;
    onChange(reason);
  }

  function release(stream) {
    for (const track of stream.getTracks()) track.stop();
  }

  function close(text) {
    const s = session;
    if (!s) return;
    session = null;
    s.events.abort();
    if (s.video.cancelVideoFrameCallback) s.video.cancelVideoFrameCallback(s.frame);
    else cancelAnimationFrame(s.frame);
    if (s.stream) release(s.stream);
    s.video.srcObject = null;
    s.resolve(false);
    notify(text);
  }

  function stop() {
    close(session?.ready ? "摄像头已关闭" : "已取消开启摄像头");
  }

  function watchFrames(s) {
    const video = s.video;
    let next = 0, last = -1;
    function tick(now, metadata) {
      if (session !== s) return;
      s.frame = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
      const frame = metadata?.presentedFrames ?? video.getVideoPlaybackQuality?.().totalVideoFrames ?? video.currentTime;
      if (frame === last || now < next || video.readyState < 2) return;
      last = frame;
      // Keep the 20 fps cadence across 30 fps inputs without catching up after a stall.
      next = Math.max(next + 50, now + 25);
      onChange("frame");
    }
    tick(performance.now());
  }

  async function connect(s) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: { ideal: "environment" } },
        audio: false,
      });
      // A dismissed session can still receive a stream from the browser permission prompt.
      if (session !== s) return release(stream);
      s.stream = stream;
      const disconnected = () => close("摄像头已断开，请检查设备后重新开启");
      const options = { signal: s.events.signal };
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState === "ended") return disconnected();
      track.addEventListener("ended", disconnected, options);
      stream.addEventListener("inactive", disconnected, options);
      s.video.addEventListener("error", disconnected, options);
      s.video.muted = true;
      s.video.playsInline = true;
      s.video.srcObject = stream;
      await s.video.play();
      if (session !== s) return;
      s.ready = true;
      s.resolve(true);
      notify("摄像头已开启");
      if (session === s) watchFrames(s);
    } catch (error) {
      if (session !== s) return;
      const errors = {
        NotAllowedError: "摄像头权限被拒绝，请在浏览器中允许访问",
        SecurityError: "浏览器安全设置禁止访问摄像头",
        NotFoundError: "未检测到摄像头，请连接设备后重试",
        NotReadableError: "无法读取摄像头，请检查设备是否被占用",
      };
      close(errors[error.name] || "摄像头启动失败，请检查设备和权限后重试");
    }
  }

  function start() {
    if (session) return session.promise;
    if (document.hidden || !navigator.mediaDevices?.getUserMedia) {
      notify(document.hidden ? "请在页面可见时开启摄像头" : "当前页面不支持摄像头，请使用 HTTPS 或本机地址及新版浏览器");
      return Promise.resolve(false);
    }
    const s = { video: document.createElement("video"), events: new AbortController(), ready: false };
    s.promise = new Promise(resolve => { s.resolve = resolve; });
    session = s;
    const options = { signal: s.events.signal };
    window.addEventListener("pagehide", stop, options);
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); }, options);
    notify("正在申请摄像头权限，可随时取消");
    if (session === s) connect(s);
    return s.promise;
  }

  function live() {
    const video = session?.video;
    return session?.ready && video.readyState >= 2 && video.videoWidth && video.videoHeight ? video : null;
  }

  function draw(ctx, source, x, y, w, h, zoom = 1) {
    if (!source || !(w > 0 && h > 0 && zoom > 0)) return false;
    const sw = source.videoWidth || source.width, sh = source.videoHeight || source.height;
    const scale = Math.min(w / sw, h / sh) * zoom;
    const dw = Math.min(w, sw * scale), dh = Math.min(h, sh * scale);
    const cw = dw / scale, ch = dh / scale;
    ctx.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch,
      x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  }

  function remaining(video = live()) {
    const slots = 12 - photos.length;
    if (!video) return slots;
    const pixels = photos.reduce((n, p) => n + p.width * p.height, 0);
    const n = Math.floor((32000000 - pixels) / (video.videoWidth * video.videoHeight));
    return Math.min(slots, Math.max(pixels ? 0 : 1, n));
  }

  function capture() {
    const video = live();
    if (!video) return false;
    const width = video.videoWidth, height = video.videoHeight;
    if (!remaining(video)) {
      notify("内存相册已满，请先下载并删除部分照片");
      return false;
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    try {
      canvas.getContext("2d").drawImage(video, 0, 0);
    } catch {
      notify("无法保存当前画面，请重试");
      return false;
    }
    // Encode only when the original is requested, keeping the shutter synchronous.
    let url;
    const name = "Z6III-" + String(++serial).padStart(4, "0") + ".png";
    photos.push({ width, height, canvas, name, get url() { return url ??= canvas.toDataURL("image/png"); } });
    index = photos.length - 1;
    notify("照片已保存到本次会话的内存相册", "album");
    return true;
  }

  function browse(delta) {
    const n = photos.length;
    if (!n || !Number.isInteger(delta)) return false;
    index = ((index + delta) % n + n) % n;
    notify("照片 " + (index + 1) + " / " + n, "album");
    return true;
  }

  function remove() {
    if (index < 0) return false;
    photos.splice(index, 1)[0].canvas.width = 0;
    index = Math.min(index, photos.length - 1);
    notify("已删除当前照片", "album");
    return true;
  }

  function clear() {
    if (!photos.length) return;
    for (const photo of photos) photo.canvas.width = 0;
    photos.length = 0;
    index = -1;
    notify("内存相册已清空", "album");
  }

  function download() {
    const photo = photos[index];
    if (!photo) return false;
    const link = document.createElement("a");
    link.download = photo.name;
    link.href = photo.url;
    if (link.href === "data:,") {
      notify("无法导出原图，请释放内存后重试");
      return false;
    }
    link.click();
    return true;
  }

  return {
    start, stop, capture, browse, remove, clear, download,
    get active() { return !!session?.ready; },
    get pending() { return !!session && !session.ready; },
    get message() { return message; },
    get count() { return photos.length; },
    get remaining() { return remaining(); },
    get index() { return index; },
    get current() { return photos[index] ?? null; },
    drawLive(ctx, x, y, w, h) { return draw(ctx, live(), x, y, w, h); },
    drawPhoto(ctx, x, y, w, h, zoom = 1) { return draw(ctx, photos[index]?.canvas, x, y, w, h, zoom); },
  };
}
