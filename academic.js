  document.getElementById('feature-calendar').style.display = (feature==='calendar' ? 'flex' : 'none');
  document.getElementById('feature-academic').style.display = (feature==='academic' ? 'flex' : 'none');
  document.getElementById('calendar-controls').style.display = (feature==='calendar' ? 'flex' : 'none');
  
  if(feature === 'academic' && _view === 'timeline') {
    renderAcademicTimeline();
  }
}

function filteredAcademicTimeline() {
  var base = [];
  if (typeof _academicTimelineData !== 'undefined' && _academicTimelineData.length) {
    base = _academicTimelineData.filter(function(r){
      var pass = true;
      if(_filters.year.size>0 && !_filters.year.has(r.academicYear)) pass=false;
      if(_filters.prog.size>0 && !_filters.prog.has(r.programme)) pass=false;
      if(_filters.sem.size>0 && !_filters.sem.has(r.semester)) pass=false;
      if(_filters.fac.size>0 && !_filters.fac.has(r.faculty)) pass=false;
      return pass;
    });
  }
  return base;
}

function renderAcademicTimeline() {
  var data = filteredAcademicTimeline();
  var sidebarHtml = '';
  var bodyHtml = '';
  var headerHtml = '';

  var labelsDiv = document.getElementById('gantt-labels');
  var headerDiv = document.getElementById('gantt-header');
  var bodyDiv = document.getElementById('gantt-body');
  var todayLine = document.getElementById('gantt-today-line');
  
  if(!data.length) {
     var totalRaw = (typeof _academicTimelineData !== 'undefined') ? _academicTimelineData.length : -1;
     var msg;
     if(totalRaw === 0) {
       msg = '<div style="padding:30px; text-align:center; color:var(--g600);">' +
             '<div style="font-size:2rem; margin-bottom:12px;">&#128203;</div>' +
             '<strong style="display:block; margin-bottom:8px; color:var(--g800);">No data found in AcademicTimeline sheet</strong>' +
             '<p style="font-size:0.85rem;">The sheet was found but it appears to be empty.<br>Please add at least one row of data to your <strong>AcademicTimeline</strong> tab in Google Sheets.</p>' +
             '</div>';
     } else if(totalRaw === -1) {
       msg = '<div style="padding:30px; text-align:center; color:var(--g600);">' +
             '<div style="font-size:2rem; margin-bottom:12px;">&#9888;&#65039;</div>' +
             '<strong style="display:block; margin-bottom:8px; color:var(--g800);">Sheet not found</strong>' +
             '<p style="font-size:0.85rem;">The <strong>AcademicTimeline</strong> tab does not exist in your Google Sheet.<br>Please create it and add your data.</p>' +
             '</div>';
     } else {
       msg = '<div style="padding:30px; text-align:center; color:var(--g600);">' +
             '<div style="font-size:2rem; margin-bottom:12px;">&#128269;</div>' +
             '<strong style="display:block; margin-bottom:8px; color:var(--g800);">No programmes match your current filters</strong>' +
             '<p style="font-size:0.85rem;">Found ' + totalRaw + ' row(s) in the sheet. Try resetting your sidebar filters.</p>' +
             '</div>';
     }
     labelsDiv.innerHTML = msg;
     headerDiv.innerHTML = '';
     bodyDiv.innerHTML = '';
     todayLine.style.display = 'none';
     return;
  }
  
  data.sort(function(a,b) {
     var cmp = String(a.academicYear).localeCompare(String(b.academicYear));
     if(cmp!==0) return cmp;
     cmp = String(a.programme).localeCompare(String(b.programme));
     if(cmp!==0) return cmp;
     cmp = String(a.semester).localeCompare(String(b.semester));
     if(cmp!==0) return cmp;
     return String(a.intake).localeCompare(String(b.intake));
  });

  var minDate = null;
  var maxDate = null;
  
  var parsedRows = [];
  data.forEach(function(r) {
     var sdStr = String(r.startDate).replace(/-/g, '/');
     if(sdStr.indexOf(' GMT') !== -1) sdStr = sdStr.split(' GMT')[0];
     if(sdStr.indexOf('T') !== -1) sdStr = sdStr.split('T')[0].replace(/-/g, '/');
     
     var sDate = new Date(sdStr);
     if(isNaN(sDate.getTime())) return; 

     var seq = String(r.timelineSequence).split(',').map(function(s){return s.trim();}).filter(function(s){return s.length>0;});
     if(seq.length===0) return;
     
     var totalWeeks = seq.length;
     var eDate = new Date(sDate.getTime());
     eDate.setDate(eDate.getDate() + (totalWeeks * 7));
     
     if(minDate === null || sDate < minDate) minDate = new Date(sDate.getTime());
     if(maxDate === null || eDate > maxDate) maxDate = new Date(eDate.getTime());
     
     parsedRows.push({
       row: r,
       sDate: sDate,
       eDate: eDate,
       seq: seq
     });
  });

  if(!parsedRows.length) {
     var debugInfo = xss(JSON.stringify(data, null, 2));
     labelsDiv.innerHTML = '<div style="padding:15px; color:var(--g600);">No valid timeline sequences found.<br><br>Debug Data:<br><pre style="font-size:10px; max-height:400px; overflow:auto;">' + debugInfo + '</pre></div>';
     headerDiv.innerHTML = '';
     bodyDiv.innerHTML = '';
     todayLine.style.display = 'none';
     return;
  }

  minDate.setDate(1);
  maxDate.setMonth(maxDate.getMonth() + 1);
  maxDate.setDate(0);

  var totalDays = Math.round((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1;
  var colWidth = 30; // Increased from 14 to 30 to comfortably fit long text without overflowing
  var totalWidth = totalDays * colWidth;

  var curD = new Date(minDate.getTime());
  var months = [];
  while(curD <= maxDate) {
    var m = curD.getMonth();
    var y = curD.getFullYear();
    var daysInM = new Date(y, m + 1, 0).getDate();
    var mWidth = daysInM * colWidth;
    months.push('<div style="width:' + mWidth + 'px; border-right:1px solid var(--g200); padding:8px 12px; font-weight:800; font-size:0.9rem; color:var(--g800); flex-shrink:0; background:var(--wh); display:flex; align-items:center;">' + curD.toLocaleString('en-us',{month:'long',year:'numeric'}) + '</div>');
    curD.setMonth(curD.getMonth() + 1);
  }

  var tickHtml = '';
  var gridHtml = '';
  var curTick = new Date(minDate.getTime());
  var day = curTick.getDay();
  var diff = curTick.getDate() - day + (day === 0 ? -6 : 1);
  curTick.setDate(diff);

  while (curTick <= maxDate) {
     if (curTick >= minDate) {
       var tOffset = Math.round((curTick - minDate) / (1000 * 60 * 60 * 24));
       var tPx = tOffset * colWidth;
       var endDate = new Date(curTick.getTime());
       endDate.setDate(endDate.getDate() + 6);
       var startText = curTick.getDate() + ' ' + curTick.toLocaleString('en-us',{month:'short'});
       var endText = endDate.getDate() + ' ' + endDate.toLocaleString('en-us',{month:'short'});
       var dText = startText + ' - ' + endText;
       tickHtml += '<div style="position:absolute; left:' + tPx + 'px; bottom:0; height:24px; border-left:1px solid var(--g300); padding-left:4px; font-size:0.7rem; font-weight:600; color:var(--g500); line-height:24px; white-space:nowrap;">' + dText + '</div>';
       gridHtml += '<div style="position:absolute; left:' + tPx + 'px; top:0; bottom:0; border-left:1px dashed var(--g200); z-index:0; pointer-events:none;"></div>';
     }
     curTick.setDate(curTick.getDate() + 7);
  }

  headerHtml = '<div style="display:flex; flex-direction:column; width:' + totalWidth + 'px;">' +
               '<div style="display:flex; height:40px; border-bottom:1px solid var(--g200);">' + months.join('') + '</div>' +
               '<div style="position:relative; height:24px; background:var(--g50);">' + tickHtml + '</div>' +
               '</div>';
  
  // Adjust gantt-header div in CSS inline via JS
  headerDiv.style.height = '64px';

  var ROW_HEIGHT = 56;
  var rowIdx = 0;

  parsedRows.forEach(function(pr, i) {
    rowIdx++;
    var isEven = (rowIdx % 2 === 0);
    var rowBg = isEven ? 'var(--wh)' : 'var(--g50)';
    
    var title = [pr.row.academicYear, pr.row.programme, pr.row.semester, pr.row.intake].filter(Boolean).join(' | ');
    var facBadge = pr.row.faculty ? ' ' + pr.row.faculty : '';
    
    var intakeHtml = pr.row.intake ? pr.row.intake : '';
    var twText = pr.row.teachingWeeks ? (intakeHtml ? ' &bull; ' : '') + pr.row.teachingWeeks + ' Wks' : '';
    
    sidebarHtml += '<div style="height:' + ROW_HEIGHT + 'px; border-bottom:1px solid var(--g200); padding:6px 12px; display:flex; flex-direction:column; justify-content:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; background:' + rowBg + ';" title="' + title + '">' +
      '<div style="display:flex; align-items:center;">' +
        '<strong style="font-size:0.9rem; color:var(--g800);">' + pr.row.programme + ' ' + pr.row.semester + facBadge + '</strong>' +
      '</div>' +
      '<span style="color:var(--g500); font-size:0.75rem; margin-top:2px;">' + intakeHtml + twText + '</span>' +
    '</div>';

    var offsetDays = Math.round((pr.sDate - minDate) / (1000 * 60 * 60 * 24));
    var offsetPx = offsetDays * colWidth;
    
    var blocksHtml = '';
    var currentOffset = offsetPx;
    var currentPhase = null;
    var phaseLength = 0;
    var blockStartPx = currentOffset;

    function renderPhaseBlock() {
       if(!currentPhase || phaseLength === 0) return;
       var bWidth = phaseLength * 7 * colWidth;
       
       var bg = 'var(--t5)'; 
       var col = '#fff';
       var lbl = currentPhase;
       
       var cp = currentPhase.toUpperCase();
       var bg = 'var(--t5)'; 
       var col = '#fff';
       var lbl = currentPhase;
       var isStandard = false;
       
       var cp = currentPhase.toUpperCase();
       if (cp === 'BREAK' || cp === 'OFF') {
          bg = 'transparent';
          col = 'var(--g500)';
          lbl = '';
       } else if (/^W\d+$/.test(cp)) {
          // Standard teaching weeks W1, W2, etc. - Hollow box design
          isStandard = true;
          bg = 'transparent';
          col = 'var(--g800)';
       } else {
          // Dynamic consistent color based on string hash using theme variables
          var palettes = [
            'var(--gantt-c1)',
            'var(--gantt-c2)',
            'var(--gantt-c3)',
            'var(--gantt-c4)',
            'var(--gantt-c5)',
            'var(--gantt-c6)',
            'var(--gantt-c7)'
          ];
          var hash = 0;
          for (var j = 0; j < cp.length; j++) {
            hash = cp.charCodeAt(j) + ((hash << 5) - hash);
          }
          var colorIdx = Math.abs(hash) % palettes.length;
          bg = palettes[colorIdx];
       }
       
       var blockTitle = lbl + " (" + phaseLength + " week" + (phaseLength>1?"s":"") + ")";
       
       if(cp !== 'BREAK' && cp !== 'OFF') {
         var borderStyle = isStandard ? 'border:1px solid var(--g300);' : 'box-shadow:0 2px 4px rgba(0,0,0,0.15);';
         blocksHtml += '<div style="position:absolute; left:' + blockStartPx + 'px; min-width:' + (bWidth-2) + 'px; width:max-content; padding:0 8px; height:28px; top:' + ((ROW_HEIGHT-28)/2) + 'px; background:' + bg + '; color:' + col + '; border-radius:6px; display:flex; align-items:center; justify-content:center; font-size:0.75rem; font-weight:800; white-space:nowrap; z-index:2; cursor:pointer; ' + borderStyle + '" title="' + blockTitle + '" onmouseover="this.style.filter=\'brightness(1.1)\'; this.style.zIndex=\'10\';" onmouseout="this.style.filter=\'none\'; this.style.zIndex=\'2\';">' + lbl + '</div>';
       }
    }

    pr.seq.forEach(function(phase) {
       if (currentPhase === phase) {
          phaseLength++;
       } else {
          renderPhaseBlock();
          currentPhase = phase;
          phaseLength = 1;
          blockStartPx = currentOffset;
       }
       currentOffset += (7 * colWidth);
    });
    renderPhaseBlock();

    bodyHtml += '<div style="height:' + ROW_HEIGHT + 'px; border-bottom:1px solid var(--g200); position:relative; width:' + totalWidth + 'px;">' + gridHtml + blocksHtml + '</div>';
  });

  labelsDiv.innerHTML = sidebarHtml;
  headerDiv.innerHTML = headerHtml;
  bodyDiv.innerHTML = bodyHtml;

  var today = new Date();
  if (today >= minDate && today <= maxDate) {
     var tOffsetDays = Math.round((today - minDate) / (1000 * 60 * 60 * 24));
     var tPx = tOffsetDays * colWidth;
     
     var dotHtml = '<div style="position:absolute; top:-4px; left:-4px; width:10px; height:10px; background:var(--error); border-radius:50%; box-shadow:0 0 8px rgba(220,53,69,0.8); z-index:10;"></div>';
     
     todayLine.style.left = tPx + 'px';
     todayLine.style.display = 'block';
     todayLine.style.background = 'rgba(220,53,69,0.7)';
     todayLine.style.zIndex = '5';
     todayLine.innerHTML = dotHtml;
  } else {
     todayLine.style.display = 'none';
     todayLine.innerHTML = '';
  }

  bodyDiv.style.width = totalWidth + 'px';
  headerDiv.style.width = totalWidth + 'px';
}

</script>
<!-- Impersonate Modal -->
<div class="moverlay" id="impersonateModal">
  <div class="mbox" style="max-width: 420px; width: 90%;">
    <div class="mhdr">
      <span class="mttl">Impersonate Lecturer</span>
      <button class="mclose" onclick="closeImpersonateModal()">&#10005;</button>
