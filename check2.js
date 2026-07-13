      return pass;
    });
  }
  return base;
}

function renderAcademicTimeline() {
  var container = document.getElementById('feature-academic');
  if(!container) return;
  var data = filteredAcademicTimeline();
  if(!data || !data.length) {
     container.innerHTML = '<div style="padding:15px; color:var(--g500);">No academic timeline data.</div>';
     return;
  }
  
  var data = filteredAcademicTimeline();
  var minDate = new Date("2099-01-01");
  var maxDate = new Date("2000-01-01");
  var parsedRows = [];

  var ATH = {
    academicYear: 0,
    programme: 1,
    semester: 2,
    faculty: 3,
    intake: 4,
    teachingWeeks: 5,
    startDate: 6,
    endDate: 7,
    timelineSequence: 8
  };

  data.forEach(function(r) {
     var sdStr = String(r.startDate).replace(/-/g, '/');
     if(sdStr.indexOf(' GMT') !== -1) sdStr = sdStr.split(' GMT')[0];
     if(sdStr.indexOf(' (Indo') !== -1) sdStr = sdStr.split(' (Indo')[0];
     var sDate = new Date(sdStr);
     
     if (isNaN(sDate.getTime())) return;
     if (sDate < minDate) minDate = new Date(sDate.getTime());
     
     var seq = String(r.timelineSequence).split(',').map(function(s){return s.trim();}).filter(function(s){return s.length>0;});
     
     var rowMax = new Date(sDate.getTime());
     rowMax.setDate(rowMax.getDate() + (seq.length * 7));
     if (rowMax > maxDate) maxDate = new Date(rowMax.getTime());

     parsedRows.push({
       row: r,
       sDate: sDate,
       seq: seq
     });
  });

  if(!parsedRows.length) {
     var debugInfo = xss(JSON.stringify(data, null, 2));
     container.innerHTML = '<div style="padding:15px; color:var(--g600);">No valid timeline sequences found.<br><br>Debug Data:<br><pre style="font-size:10px; max-height:400px; overflow:auto;">' + debugInfo + '</pre></div>';
     return;
  }

  // Adjust minDate to the Monday of its week
  var day = minDate.getDay();
  var diff = minDate.getDate() - day + (day === 0 ? -6 : 1);
  minDate.setDate(diff);

  var weeks = [];
  var curTick = new Date(minDate.getTime());
  while (curTick < maxDate) {
      weeks.push(new Date(curTick.getTime()));
      curTick.setDate(curTick.getDate() + 7);
  }

  var tableHtml = '<table style="border-collapse: separate; border-spacing: 0; width: 100%; min-width: max-content; text-align: center;">';
  
  // THEAD
  tableHtml += '<thead style="position: sticky; top: 0; z-index: 30;">';
  
  // Month Row
  tableHtml += '<tr>';
  tableHtml += '<th rowspan="2" style="position: sticky; left: 0; z-index: 40; background: var(--wh); border-right: 1px solid var(--g200); border-bottom: 1px solid var(--g200); min-width: 120px; white-space: nowrap; padding: 12px 20px; text-align: left; font-weight: 800; color: var(--g800);">Programme List</th>';
  
  var currentMonth = -1;
  var monthColspan = 0;
  var monthName = '';
  
  for (var i = 0; i < weeks.length; i++) {
      var wDate = weeks[i];
      if (wDate.getMonth() !== currentMonth) {
          if (monthColspan > 0) {
              tableHtml += '<th colspan="' + monthColspan + '" style="background: var(--wh); border-bottom: 1px solid var(--g200); border-right: 1px solid var(--g200); padding: 8px; font-weight: 800; color: var(--g800);">' + monthName + '</th>';
          }
          currentMonth = wDate.getMonth();
          monthName = wDate.toLocaleString('en-us',{month:'long',year:'numeric'});
          monthColspan = 1;
      } else {
          monthColspan++;
      }
  }
  if (monthColspan > 0) {
      tableHtml += '<th colspan="' + monthColspan + '" style="background: var(--wh); border-bottom: 1px solid var(--g200); border-right: 1px solid var(--g200); padding: 8px; font-weight: 800; color: var(--g800);">' + monthName + '</th>';
  }
  tableHtml += '</tr>';
  
  // Week Row
  tableHtml += '<tr>';
  for (var i = 0; i < weeks.length; i++) {
      var wDate = weeks[i];
      var endDate = new Date(wDate.getTime());
      endDate.setDate(endDate.getDate() + 6);
      var startText = wDate.getDate() + ' ' + wDate.toLocaleString('en-us',{month:'short'});
      var endText = endDate.getDate() + ' ' + endDate.toLocaleString('en-us',{month:'short'});
      var dText = startText + ' - ' + endText;
      
      tableHtml += '<th style="background: var(--g50); border-bottom: 1px solid var(--g200); border-right: 1px dashed var(--g200); padding: 6px 10px; font-size: 0.7rem; font-weight: 700; color: var(--g500); min-width: 120px;">' + dText + '</th>';
  }
  tableHtml += '</tr></thead>';

  // TBODY
  tableHtml += '<tbody style="background: var(--wh);">';
  
  parsedRows.forEach(function(pr, i) {
      var isEven = (i % 2 === 0);
      var rowBg = isEven ? 'var(--wh)' : 'var(--g50)';
      
      var title = [pr.row.academicYear, pr.row.programme, pr.row.semester, pr.row.intake].filter(Boolean).join(' | ');
      var facBadge = pr.row.faculty ? '<span style="background:var(--p1); color:#ffffff; padding:1px 6px; border-radius:12px; font-size:0.6rem; margin-left:6px; font-weight:800; letter-spacing:0.5px;">' + pr.row.faculty + '</span>' : '';
      var intakeHtml = pr.row.intake ? pr.row.intake : '';
      var twText = pr.row.teachingWeeks ? (intakeHtml ? ' &bull; ' : '') + pr.row.teachingWeeks + ' Wks' : '';
      
      var pHash = 0;
      var pStr = pr.row.programme;
      for (var k = 0; k < pStr.length; k++) {
        pHash = pStr.charCodeAt(k) + ((pHash << 5) - pHash);
      }
      var palettes = ['var(--gantt-c1)','var(--gantt-c2)','var(--gantt-c3)','var(--gantt-c4)','var(--gantt-c5)','var(--gantt-c6)','var(--gantt-c7)'];
      var rowAccent = palettes[Math.abs(pHash) % palettes.length];
      
      tableHtml += '<tr style="background:' + rowBg + ';">';
      
      // Sidebar Cell
      tableHtml += '<td style="position: sticky; left: 0; z-index: 20; background: ' + rowBg + '; border-left: 4px solid ' + rowAccent + '; border-right: 1px solid var(--g200); border-bottom: 1px solid var(--g200); padding: 4px 10px; text-align: left; vertical-align: middle;">';
      tableHtml += '<div style="display:flex; flex-direction:column; justify-content:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="' + title + '">';
      tableHtml += '<strong style="font-size:0.8rem; color:var(--g800); line-height:1.2; display:flex; align-items:center;">' + pr.row.programme + ' ' + pr.row.semester + facBadge + '</strong>';
      tableHtml += '<span style="color:var(--g500); font-size:0.65rem; margin-top:2px; line-height:1.2;">' + intakeHtml + twText + '</span>';
      tableHtml += '</div></td>';

      var startWeekIdx = 0;
      for(var w = weeks.length - 1; w >= 0; w--) {
          if (pr.sDate >= weeks[w]) {
              startWeekIdx = w;
              break;
          }
      }

      for (var j = 0; j < startWeekIdx; j++) {
          tableHtml += '<td style="border-bottom: 1px solid var(--g200); border-right: 1px dashed var(--g200);"></td>';
      }

      var currentWeekIdx = startWeekIdx;
      var phaseIdx = 0;
      while (phaseIdx < pr.seq.length) {
          var currentPhase = pr.seq[phaseIdx];
          var phaseLength = 1;
          
          while (phaseIdx + phaseLength < pr.seq.length && pr.seq[phaseIdx + phaseLength] === currentPhase) {
              phaseLength++;
          }
          
          var bg = 'var(--t5)'; 
          var col = '#fff';
          var lbl = currentPhase;
          var isStandard = false;
          var cp = currentPhase.toUpperCase();
          var isGap = false;

          if (cp === 'BREAK' || cp === 'OFF') {
             isGap = true;
          } else if (/^W\d+$/.test(cp)) {
             isStandard = true;
             bg = 'transparent';
             col = 'var(--g800)';
          } else {
             var palettes = ['var(--gantt-c1)','var(--gantt-c2)','var(--gantt-c3)','var(--gantt-c4)','var(--gantt-c5)','var(--gantt-c6)','var(--gantt-c7)'];
             var hash = 0;
             for (var k = 0; k < cp.length; k++) {
               hash = cp.charCodeAt(k) + ((hash << 5) - hash);
             }
             bg = palettes[Math.abs(hash) % palettes.length];
          }

          var blockHtml = '';
          if (!isGap) {
             var borderStyle = isStandard ? 'border:1px solid var(--g300);' : 'box-shadow:0 2px 4px rgba(0,0,0,0.15);';
             var blockTitle = lbl + " (" + phaseLength + " week" + (phaseLength>1?"s":"") + ")";
             blockHtml = '<div style="margin: 2px auto; width: max-content; min-width: 80%; padding: 3px 8px; background:' + bg + '; color:' + col + '; border-radius:4px; font-size:0.7rem; font-weight:800; white-space:nowrap; line-height:1.2; ' + borderStyle + '" title="' + blockTitle + '">' + lbl + '</div>';
          }
          
          tableHtml += '<td colspan="' + phaseLength + '" style="border-bottom: 1px solid var(--g200); border-right: 1px dashed var(--g200); vertical-align: middle; padding: 0; text-align: center;">' + blockHtml + '</td>';
          
          currentWeekIdx += phaseLength;
          phaseIdx += phaseLength;
      }

      for (var j = currentWeekIdx; j < weeks.length; j++) {
          tableHtml += '<td style="border-bottom: 1px solid var(--g200); border-right: 1px dashed var(--g200);"></td>';
      }

      tableHtml += '</tr>';
  });

  tableHtml += '</tbody></table>';
  container.innerHTML = '<div id="academic-table-wrap" style="min-width: 100%; width: max-content; position: relative;">' + tableHtml + '<div id="academic-today-line" style="position:absolute; top:0; bottom:0; width:2px; background:var(--error); z-index:25; display:none; pointer-events:none; box-shadow:0 0 4px rgba(220,53,69,0.5);"></div></div>';

  var today = new Date();
  if (today >= minDate && today <= maxDate) {
      requestAnimationFrame(function() {
          var ths = container.querySelectorAll('thead tr:nth-child(2) th');
          var targetTh = null;
          var exactRatio = 0;
          for (var i = 0; i < weeks.length; i++) {
              var wStart = weeks[i];
              var wEnd = new Date(wStart.getTime());
              wEnd.setDate(wEnd.getDate() + 7);
              if (today >= wStart && today < wEnd) {
                  targetTh = ths[i];
                  exactRatio = (today - wStart) / (wEnd - wStart);
                  break;
              }
          }
          if (targetTh) {
              var line = document.getElementById('academic-today-line');
              var leftPx = targetTh.offsetLeft + (targetTh.offsetWidth * exactRatio);
              line.style.left = leftPx + 'px';
              line.style.width = '3px';
              line.style.boxShadow = '0 0 6px rgba(239,68,68, 0.8)';
              line.style.display = 'block';
              
              var dotHtml = '<div style="position:absolute; top:36px; left:-5px; width:13px; height:13px; background:var(--error); border-radius:50%; box-shadow:0 0 8px rgba(220,53,69,1); z-index:30;"></div>';
              line.innerHTML = dotHtml;
          }
      });
  }
}

</script>
<!-- Impersonate Modal -->
