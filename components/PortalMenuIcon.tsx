/** Consistent, lightweight vector menu icons; no external font or dependency. */
const paths:Record<string,string[]>={
 "⌂":["M3 10.5 12 3l9 7.5","M5 10v10h5v-6h4v6h5V10"],
 "★":["m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"],
 "◩":["M3 4h18v16H3z","m3 16 8-8 4 4 6-5","M9 20v-6"],
 "✣":["M12 3v18M3 12h18","m5 5 14 14m0-14L5 19"],
 "✓":["m5 12 4 4L19 6"],
 "☑":["M4 4h16v16H4z","m7 12 3 3 7-7"],
 "✉":["M3 5h18v14H3z","m3 5 9 8 9-8"],
 "□":["M6 3h8l4 4v14H6z","M14 3v5h4M9 12h6m-6 4h6"],
 "▥":["M4 20V4m0 16h16M8 16v-5m5 5V7m5 9V4"],
 "⌖":["M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z","M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6"],
 "♙":["M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8","M4 21v-2a8 8 0 0 1 16 0v2"],
 "↗":["M5 19 19 5M9 5h10v10"],
 "⚙":["M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1","M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10"],
 "☼":["M3 12h18M6 8v8m6-11v14m6-11v8"],
 "▤":["M4 4h16v16H4zM8 8h8m-8 4h8m-8 4h5"],
 "●":["M6 9a6 6 0 0 1 12 0v5l2 3H4l2-3zM10 21h4"],
 "☎":["M6 3 3 6c1 7 8 14 15 15l3-3-5-4-3 3c-3-1-5-3-6-6l3-3z"],
 "◷":["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18","M12 7v5l4 2"],
 "✚":["M12 4v16M4 12h16"],
 "✦":["M12 21v-9M12 15C3 15 4 5 4 5c7 0 8 5 8 7M12 12c0-6 5-9 9-9 0 8-4 12-9 12"],
 "⌘":["M8 8h8v8H8zM8 8H5a3 3 0 1 1 3-3v3m8 0V5a3 3 0 1 1 3 3h-3M8 16v3a3 3 0 1 1-3-3h3m8 0h3a3 3 0 1 1-3 3v-3"],
 "⚠":["M12 3 22 20H2zM12 9v5m0 3v.2"],
 "◇":["M12 3 21 12l-9 9-9-9z"],
 "◉":["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18","M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8"],
 "!":["M12 3 22 20H2zM12 9v5m0 3v.2"],
 "☁":["M6 18a4 4 0 0 1-1-8 7 7 0 0 1 13-1 5 5 0 0 1 0 9z"]
};
export function PortalMenuIcon({symbol}:{symbol:string}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{(paths[symbol]??paths["□"]).map((d,i)=><path key={i} d={d}/>)}</svg>
}
