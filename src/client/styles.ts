export const styles = `
.dqi-question { line-height:1.5; padding:1px 0 4px; text-align:start }
.dqi-question .dqi-caption,.dqi-question small { display:block; color:var(--sub); font-size:13px }
.dqi-question h3 { font:inherit; font-weight:500; margin:4px 0 10px; white-space:pre-wrap }
.dqi-question label { display:flex; align-items:flex-start; gap:10px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; margin-block:6px; padding:9px 12px; cursor:pointer; white-space:pre-wrap }
.dqi-question label:hover,.dqi-question label:has(:checked) { background:var(--hover) }
.dqi-question label:has(:checked) { border-color:var(--dsw-alias-border-l3) }
.dqi-question input { flex:none; margin:3px 0; inline-size:15px; block-size:15px; accent-color:var(--dsw-alias-button-primary-fill) }
.dqi-question em { margin-inline-start:6px; font:inherit; font-size:12px; color:var(--sub) }
.dqi-question textarea { display:block; width:100%; padding:9px 12px; box-sizing:border-box; margin-top:10px; font:inherit; color:inherit; background:transparent; field-sizing:content; resize:vertical; min-height:42px; max-height:25vh; border:1px solid var(--dsw-alias-border-l3); border-radius:12px }
.dqi-question button.dqi-cancel { margin-top:8px; color:var(--sub); padding:3px 5px; font-size:12px }
.diu-panel:has(.dqi-question) .diu-actions button { padding-inline:12px }
.diu-panel:has(.dqi-question) .diu-actions button:disabled { opacity:.48 }
.diu-panel:has(.dqi-question) footer { padding-bottom:0; flex-wrap:wrap; justify-content:space-between }
`
