with open('Index.html', 'r') as f:
    lines = f.readlines()

new_content = """              if (isPriority) {
                // Paint a small triangle in the top-left corner using linear-gradient
                bgStyle = 'background:linear-gradient(135deg, var(--g800) 5px, var(--wh) 5px);overflow:hidden;';
                titleSuffix = ' (Priority Cover: teaches same Subject & Level)';
              }

              var isInspected = _inspectSubAbbrs.has(l.abbr);
              var addStyle = '';
              if (isInspected) {
                var _arr = Array.from(_inspectSubAbbrs);
                var inspIdx = _arr.indexOf(l.abbr);
                var pIdx = (inspIdx % 5) + 1;
                addStyle = 'background:var(--p'+pIdx+'-bg)!important;color:var(--wh)!important;border-color:var(--p'+pIdx+'-bg)!important;';
              }

              coverHtml += '<span class="slot-line2" style="color:'+lc.tx+';'+bgStyle+'border:1.5px solid '+lc.bd+';cursor:pointer;margin:0;'+addStyle+'" title="'+xss(l.name||l.abbr)+titleSuffix+'" onclick="inspectSubstitute(\\''+xss(l.abbr).replace(/'/g, "\\\\'")+'\\')">'+xss(l.abbr)+'</span>';
            });
            coverHtml += '</div>';
          }

          bh += '<div class="slot-card' + (isOnline ? ' online' : '') + '"'
            +' style="background:'+col.bg+';border:1px solid '+col.bd+';border-left:3px solid '+col.bd+';border-radius:6px;padding:7px 8px 9px 8px;margin-bottom:4px;box-shadow:0 1px 4px rgba(0,0,0,0.07);position:relative;overflow:hidden;">'
            +'<div class="slot-line1" style="color:'+col.tx+';font-size:0.68rem;font-weight:700;white-space:normal;line-height:1.4;">'+line+'</div>'
            +modeTag
            +roomTag
            +coverHtml
            +'</div>';
        });

        bh += inspectHtml;
        bh += '</td>';
      }
    });
    bh += '</tr>';
  });

  document.getElementById('sub-matrix-body').innerHTML = bh;
}

/* ═══════════════════════════════════════════════════════════
   TIMELINE LOGIC
═══════════════════════════════════════════════════════════ */
var _calDate = new Date();
"""

# Replace lines 2318 to 2415 (0-indexed 2317 to 2415)
del lines[2317:2415]
lines.insert(2317, new_content)

with open('Index.html', 'w') as f:
    f.writelines(lines)
