const paths={
  play:'M6 3.5 21 12 6 20.5Z',
  video:'M21.5 12A9.5 9.5 0 1 1 2.5 12a9.5 9.5 0 0 1 19 0ZM10 8.5l5.4 3.5-5.4 3.5Z',
  github:'M12 1.7A10.3 10.3 0 0 0 8.7 21.8c.52.1.71-.22.71-.5v-1.92c-2.89.63-3.5-1.21-3.5-1.21-.48-1.19-1.15-1.51-1.15-1.51-.94-.65.08-.63.08-.63 1.04.07 1.59 1.07 1.59 1.07.93 1.59 2.44 1.13 3.04.86.09-.67.36-1.13.66-1.4-2.31-.26-4.73-1.15-4.73-5.11 0-1.14.4-2.06 1.07-2.78-.1-.26-.46-1.32.1-2.74 0 0 .87-.28 2.85 1.06A9.92 9.92 0 0 1 12 6.65c.88 0 1.78.12 2.61.35 1.98-1.34 2.85-1.06 2.85-1.06.57 1.42.21 2.48.1 2.74.67.72 1.07 1.64 1.07 2.78 0 3.97-2.43 4.85-4.74 5.1.37.32.7.96.7 1.94v2.8c0 .28.19.6.71.5A10.3 10.3 0 0 0 12 1.7Z',
  xr:'M5.5 5.5h13a3 3 0 0 1 3 2.8l.5 6.6c.22 3.1-2.3 4.2-4.2 4.2-2.8 0-3.4-3.4-5.8-3.4s-3 3.4-5.8 3.4c-1.9 0-4.4-1.1-4.2-4.2l.5-6.6a3 3 0 0 1 3-2.8ZM7 11h.3m9.4 0h.3',
  volume:'M3 9h4l5-4v14l-5-4H3ZM16 9a4.3 4.3 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12',
  mute:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5',
  arrow:'M3 12h17m-7-7 7 7-7 7',
  north:'M6 18 18 6M7 6h11v11',
  back:'M21 12H4m7 7-7-7 7-7',
  down:'M12 3v17m7-7-7 7-7-7',
  expand:'M9 4H4v5m11 11h5v-5M9 20H4v-5M15 4h5v5',
  close:'M5 5l14 14M5 19 19 5',
  menu:'M3 6h18M3 12h18M3 18h18',
  pause:'M8 5v14m8-14v14',
  add:'M4 12h16M12 4v16',
  minus:'M4 12h16',
  fit:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 12h8M12 8v8',
  left:'M4 5v5h5M4 10a8.6 8.6 0 1 1 2.2 8.2',
  right:'M20 5v5h-5m5 0a8.6 8.6 0 1 0-2.2 8.2',
  search:'M16.7 16.7 22 22m-3-11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-12 0h8m-4-4v8',
  lock:'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1Zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2',
  cog:'M10 2h4l.8 2.7 2 .9 2.6-.9 2 3.4-2.1 2v3.8l2.1 2-2 3.4-2.6-.9-2 .9L14 22h-4l-.8-2.7-2-.9-2.6.9-2-3.4 2.1-2v-3.8l-2.1-2 2-3.4 2.6.9 2-.9ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  chart:'M9 4H5v17h14V4h-4M9 2h6v4H9ZM8 11h8m-8 4h6',
  pulse:'M1 12h6l3-9 4 18 3-9h6',
  heart:'M12 21 3.7 12.7C-1.7 6.2 6.2 0 12 6.6c5.8-6.6 13.7-.4 8.3 6.1Z',
  drop:'M12 2c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12Zm-3 12c0 1.6 1 3 3 3',
  flask:'M9 3h6m-5 0v6L3.5 19q-.5 2 2 2h13q2.5 0 2-2L14 9V3M7 14h10',
  bone:'M8.6 6c.5-4.5-5.5-5.5-5.6-.7-4.5.1-3 6.2 1.4 5.6l10 9c-.3 4.1 5.8 4.2 5.8.4 4.1-1 3.8-6.3-1.1-6Z',
  alien:'M4 10C4-1 20-1 20 10c0 5-5 12-8 12S4 15 4 10Zm3 0 3 3m7-3-3 3',
  skull:'M8 21v-4a8 8 0 1 1 8 0v4Zm1-11v1m6-1v1m-3 7v3',
  bolt:'M13 2 4 14h7l-1 8L20 9h-8Z',
  timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 2h4m-2 0v4m7 2 2-2m-9 8 3-4',
  bulb:'M9 18h6c0-4 4-4 4-9a7 7 0 1 0-14 0c0 5 4 5 4 9ZM10 22h4M9 9l3 3 3-3m-3 3v6',
  spark:'m11 2 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM19 2v4m-2-2h4m-2 12v6m-3-3h6',
  calendar:'M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4m-8 7h1m3 0h1m3 0h1m-9 3h1',
  team:'M6 14c-4 0-5 3-5 6h13c0-3-1-6-5-6ZM11 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm4-3a3.5 3.5 0 0 1 0 7m2 3c4 0 5 3 5 6h-4',
  hospital:'M5 21V3h14v18M2 21h20M9 8h6m-3-3v6m-3 10v-6h6v6',
  star:'m12 2 3.1 6.4L22 9.5l-5.1 4.9 1.2 7-6.1-3.3-6.1 3.3 1.2-7L2 9.5l6.9-1.1Z',
  check:'m4 12 5.5 5.5L20 6',
  exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 11v5m0-9v.5',
  alert:'M12 2 1.5 21h21ZM12 9v5m0 3v.5',
  lens:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  bag:'M4 7h16l1 14H3ZM8 9V6a4 4 0 0 1 8 0v3',
  desktop:'M3 4h18v13H3ZM9 21h6m-3 0v-4',
  phone:'M6 2h12v20H6ZM11 19h2',
  globe:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
  rotate:'M9 4 5 8l4 4M5 8c6-4 17-1 17 4 0 3-5 6-10 6-5 0-10-3-10-6'
}
export function icon(name,size=20){
  const filled=name==='play'||name==='github'
  return '<svg aria-hidden="true" class="icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="'+(filled?'none':'currentColor')+'" stroke-width="'+(name==='pause'?3:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name]||paths.pulse)+'"/></svg>'
}
export function icons(where=document) {
  for(const el of where.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon,el.dataset.size||20)
}
export function portrait(id, label='') {
  return '<span class="portrait" role="img" aria-label="'+label+'" style="--px:'+id%3*50+'%;--py:'+Math.floor(id/3)*100+'%"></span>'
}
