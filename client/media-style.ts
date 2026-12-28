// Scoped to the file panel. All UI colors and type come from Paseo.
export const playerCss = `
.myp-media{container-type:inline-size;display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;flex:1;background:var(--base);color:var(--ink);font-family:var(--paseo-ui-font,var(--fontFamily-ui,inherit))}
.myp-media.pending{align-items:center;justify-content:center;gap:12px;font-size:.875em;text-align:center}
.myp-media .levels{display:flex;align-items:center;gap:3px;height:26px;color:var(--accent)}
.myp-media .levels i{width:3px;height:10px;border-radius:3px;background:currentColor}
.myp-media .levels i:nth-child(even){height:18px;animation-delay:-.3s}
.myp-media .levels i:nth-child(3){height:26px;animation-delay:-.6s}
@media (prefers-reduced-motion:no-preference){
  .myp-media .levels i{animation:myp-level .9s ease-in-out infinite alternate}
}
@keyframes myp-level{from{transform:scaleY(.35)}to{transform:scaleY(1)}}
.myp-media *{box-sizing:border-box}
.myp-media :is(.track,.screen){position:relative;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;flex:1;min-height:0;overflow:hidden}
.myp-media video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;cursor:pointer}
.myp-media [role=alert]{position:absolute;padding:10px;background:var(--bar);border-radius:9px}
.myp-media .track{background:radial-gradient(ellipse at 32% 64%,color-mix(in srgb,var(--accent) 10%,transparent),transparent 64%)}
.myp-media article{text-align:center;width:min(86%,900px);min-width:0}
.myp-media h2{font-size:var(--title);font-weight:600;letter-spacing:.04em;margin:0 0 7px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.myp-media :is(small,time){font:var(--code) var(--fontFamily-mono,monospace);font-variant-numeric:tabular-nums;white-space:nowrap}
.myp-media :is(small,p,.total){color:var(--muted)}
.myp-media .wave{height:min(23cqw,150px);position:relative;margin-top:22px;cursor:pointer}
.myp-media .wave svg{position:absolute;inset:0;width:100%;height:100%;color:var(--muted);opacity:.54}
.myp-media .wave svg:last-child{color:var(--accent);opacity:1;clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
.myp-media .wave:before,.myp-media .wave:after{content:'';position:absolute;top:5%;left:var(--pos);background:var(--accent);height:90%;width:1px}
.myp-media .wave:after{border-radius:50%;width:6px;height:6px;transform:translate(-42%,-50%)}
.myp-media .controls{display:flex;flex:none;align-items:center;gap:10px;min-height:58px;margin:10px 15px 14px;padding:6px 12px;border-radius:32px;border:1px solid var(--edge);background:linear-gradient(115deg,color-mix(in srgb,var(--accent) 8%,var(--bar)),var(--bar) 46%);box-shadow:0 5px 15px color-mix(in srgb,var(--ink) 5%,transparent)}
.myp-media button{font:inherit;font-weight:550;font-size:var(--small);background:none;color:inherit;display:grid;place-items:center;cursor:pointer;border:none;min-width:34px;height:34px;padding:0;border-radius:10px}
.myp-media button:is(:hover,[aria-pressed=true]){background:var(--raised);color:var(--accent)}
.myp-media button.primary{background:var(--accent);color:var(--on);border-radius:50%;min-width:36px;height:36px}
.myp-media :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.myp-media input{appearance:none;flex:1;min-width:0;width:0;height:28px;background:transparent;margin:0;cursor:pointer;accent-color:var(--accent)}
.myp-media input::-webkit-slider-runnable-track{height:4px;border-radius:8px;background:linear-gradient(90deg,var(--accent) var(--pos),color-mix(in srgb,var(--muted) 36%,transparent) var(--pos))}
.myp-media input::-webkit-slider-thumb{appearance:none;width:10px;height:10px;margin-top:-3px;border-radius:50%;background:var(--accent)}
@container (max-width:465px){.myp-media .controls{gap:5px;margin:6px;padding:4px 7px;min-height:48px}.myp-media .total{display:none}.myp-media button{min-width:29px}}
@container (max-width:285px){.myp-media time{display:none}.myp-media .controls{gap:2px;margin:3px}}
`;
