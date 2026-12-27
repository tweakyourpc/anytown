const lines={
 block:'M12 2 2.6 7.2v10L12 22l9.4-4.8v-10L12 2Zm0 20V12.2m9.4-5L12 12.2l-9.4-5m5-2.75 9.2 5.15v4.1',
 street:'M2 21h20M4 20V6.5L12 3v17m0-11h7.5v11M8 9v1m0 3v1m8-1v1m-8 3v3m8-3v3',
 first:'M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 drone:'M7 4a3 3 0 1 1-3 3m13-3a3 3 0 1 0 3 3M7 20a3 3 0 1 0-3-3m13 3a3 3 0 1 1 3-3M6 6l12 12m0-12L6 18m4-8h4v4h-4z',
 map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16',
 pause:'M8 5v14M16 5v14',
 play:'M6 4 19 12 6 20z',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 close:'M6 6l12 12M18 6 6 18',
 back:'m11 5-7 7 7 7M4 12h16',
 next:'m9 6 6 6-6 6',
 weather:'M3 18h18M6 21h12M6 14a6 6 0 1 1 12 0M12 1v3M2 14h1m18 0h1M4 5l2 2m12 0 2-2',
 radio:'M4 9h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM4 9l13-6m-6 11.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM15 13h3m-3 3h3',
 home:'M2 11 12 3l10 8m-18-1v11h6v-7h4v7h6V10',
 settings:'M3 6h4m5 0h9M3 12h10m5 0h3M3 18h4m5 0h9M12 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zm6 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zm-6 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9.25 9a2.8 2.8 0 1 1 4.45 2.4c-1.4 1-1.7 1-1.7 2.6m0 3v.1',
 pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-4.4 0a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 1 1 5.2 0Z',
 wheel:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 11h6l2 2v7m10-9h-6l-2 2v7',
 speech:'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-6 4v-4H3V6a2 2 0 0 1 2-2Zm2 5h10M7 13h6',
 plane:'m3 15 7-6 1-6 1-1 1 1 1 6 7 6v2l-7-3-1 5 2 2-3-1-3 1 2-2-1-5-7 3z',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',
 mouse:'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0zM12 5v4',
 flag:'M5 21V4m0 1c4-4 8 4 15 0v9c-6 4-11-4-15 0',
 film:'M3 4h18v16H3zM7 4v16M17 4v16M4 9h3m10 0h3M4 15h3m10 0h3M7 12h10',
 clean:'M3 3l18 18M10 5.2A11 11 0 0 1 12 5c6.2 0 10 7 10 7a18 18 0 0 1-3.4 4M6.5 6.8A17 17 0 0 0 2 12s3.8 7 10 7a10 10 0 0 0 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2',
 filter:'M3 5h18l-7 8v5l-4 2v-7z',
 search:'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm5.4 12.9L21 21'
}
export function icon(name){
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="'+(name==='pause'?4:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+lines[name]+'"/></svg>'
}
