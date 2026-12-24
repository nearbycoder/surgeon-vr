// Silhouettes for the instrument tray. The in-hand working models are in Blood.
export const shapes=[
 'M7 27 23 11l4 4-16 16-5 1Zm16-16 5-5c2-2 5-2 8-2l-7 9-2 2M11 24l2 2m1-5 2 2m1-5 2 2',
 'M13 23 33 4 21 21l-5 12m-5-8 6-20 4 15M13 28a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm10 4a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 'M30 4 5 28q-2 3 2 4L33 11l-2-3M30 4l3 1M9 26l2 2m0-4 2 2m0-4 2 2',
 'M8 28 21 15l4 4-13 13ZM14 8l18 18M17 11l6-6 5 5m1 13 6-6-5-5M4 31l4 4',
 'M12 23 7 28l5 5 9-9-5-5ZM29 5l3 1 1 3 3 1v4l-3 2v3l-3 1-2 3-4-1-3 1-3-3-3-1v-4l-2-2 2-3V7l4-1 2-3 4 1 3-1ZM27 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 'M18 8l10 10-11 11L7 19ZM9 21l-5 9 4 4 9-6M21 10l5-4 5 5-4 4m2-7 6-6M14 17l5 5m-2-8 5 5',
 'M11 23 24 10l5 5-13 13Zm13-13 5-5q2-2 5 0m-21 22Q3 32 5 23l1-4M19 15l5 5',
 'M5 30 30 5l5 5L10 35Zm3-3L20 6q2-3 5-1l3 3M19 18l4 4m-1-7 4 4',
 'M6 29 21 14l4 4-15 15Zm17-13 8-8m1 7c5-2 4-10-1-11-6-1-10 3-9 7M7 29Q-1 23 6 16t15 0',
 'M4 12l9-9 6 6-9 10Zm17 12 9-9 6 6-9 9Zm-9-7 4 4q-8 10-3 13t12-6l-3-3M18 10l5-1-1 4h5',
 'M7 27 17 17 14 9l5-5 15 15-5 5-7-3-10 11ZM20 10l9 9M9 30q-3 6-6 1',
 'M6 28l11-11 6 6-11 11ZM17 17l7-7 5 5-7 7M27 12q8-6 4-9m-1 0h4M10 25l5 5',
 'M8 27 15 20l6 6-7 7ZM15 20l1-7 7-7 7 1 3 4m-10 0 2 6 6 1 4-4M20 25l9-4M9 30l-5 4',
 'M5 30 19 16l5 5-14 14Zm13-15 4-4 7 7-4 4m-1-10 4-2 3 3-3 4m2-7 6-7M15 21l4 4',
 'M6 30 20 16l4 4-14 14ZM18 15c5-6 10-3 11-11l7 7c-9 1-5 8-12 10M26 5l10 10'
]
export function toolIcon(id){
  return '<svg class="implement" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(shapes[id]??shapes[0])+'"/></svg>'
}
