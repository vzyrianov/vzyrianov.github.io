(() => {
  'use strict';
  const folder = 'hd/Karlsruhe-Turn/';
  const clips = [
    ['00_Map-to-LiDAR', 'Map to LiDAR'],
    ['01_HD-Map', 'HD map'],
    ['02_Procedural', 'Procedural scene'],
    ['03_LiDAR-Overlay', 'LiDAR overlay'],
    ['04_Point-Cloud', 'Point cloud'],
    ['05_Tracking', 'Tracking view'],
    ['06_Tracking-LiDAR', 'Tracking + LiDAR'],
    ['07_Street-Level', 'Street level']
  ];
  const player = $('#hd-player');
  const views = $('#hd-views');
  const download = $('#hd-download');
  const title = $('#hd-title');
  const start = $('#hd-start');
  const play = $('#hd-play');
  const slider = $('#hd-time');
  const clock = $('#hd-clock');
  const stage = $('#hd-stage');
  const expand = $('#hd-expand');
  let active;
  let seekTo = 0;

  function stamp(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  function showTime(seconds) {
    slider.value = seconds;
    clock.value = stamp(seconds) + ' / ' + stamp(slider.max);
  }
  function toggle() {
    start.hidden = true;
    if (player.paused) playVideo(player);
    else player.pause();
  }
  play.onclick = start.onclick = player.onclick = toggle;
  player.onplay = () => icon(play, true, 'video');
  player.onpause = () => icon(play, false, 'video');
  player.ontimeupdate = () => {
    if (player.readyState) showTime(player.currentTime);
  };
  player.onloadedmetadata = () => {
    slider.max = player.duration;
    player.currentTime = Math.min(seekTo, Math.max(0, player.duration - .01));
    showTime(player.currentTime);
    seekTo = 0;
  };
  player.onerror = () => {
    title.textContent = 'Video unavailable';
  };
  slider.oninput = () => {
    player.pause();
    const t = Number(slider.value);
    if (player.readyState) player.currentTime = t;
    else {
      seekTo = t;
      if (!start.hidden) player.preload = 'auto';
    }
    start.hidden = true;
    showTime(t);
  };

  function switchView(button) {
    if (button === active) return toggle();
    const resume = !player.paused || (!start.hidden && !reduced);
    seekTo = player.readyState ? player.currentTime : seekTo;
    active.setAttribute('aria-pressed', 'false');
    active = button;
    active.setAttribute('aria-pressed', 'true');
    const video = button.dataset.video;
    title.textContent = button.textContent;
    player.setAttribute('aria-label', 'Karlsruhe · ' + title.textContent);
    download.href = video;
    start.hidden = true;
    player.pause();
    player.removeAttribute('poster');
    player.src = video;
    player.preload = 'auto';
    if (resume) playVideo(player);
  }

  const buttons = clips.map(([file, label]) => {
    const stem = folder + file;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.video = stem + '.mp4';
    button.setAttribute('aria-pressed', 'false');
    const thumbnail = new Image(352, 198);
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    thumbnail.src = stem + '.jpg';
    button.append(thumbnail, label);
    button.onclick = () => switchView(button);
    return button;
  });
  views.replaceChildren(...buttons);
  active = buttons[0];
  active.setAttribute('aria-pressed', 'true');

  expand.onclick = async () => {
    if (document.fullscreenElement === stage) return document.exitFullscreen();
    try {
      if (document.fullscreenEnabled) {
        await stage.requestFullscreen();
        return;
      }
      if (player.webkitEnterFullscreen && player.readyState) {
        player.webkitEnterFullscreen();
        return;
      }
    } catch {}
    large.preload = 'auto';
    preview(player);
    player.pause();
    detail.addEventListener('close', () => {
      large.preload = 'none';
      if (!large.readyState) return;
      start.hidden = true;
      player.currentTime = large.currentTime;
      if (!large.paused) playVideo(player);
    }, {capture: true, once: true});
  };
  document.addEventListener('fullscreenchange', () => {
    const full = document.fullscreenElement === stage;
    expand.title = full ? 'Exit fullscreen' : 'Fullscreen';
    expand.setAttribute('aria-label', expand.title);
    expand.querySelector('use').setAttribute('href', full ? '#close' : '#expand');
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !document.fullscreenElement) player.pause();
  }).observe(player);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) player.pause();
  });
})();
