
var _tlFeature = 'calendar';
function switchTimelineFeature(feature) {
  _tlFeature = feature;
  document.getElementById('btn-feat-calendar').classList.toggle('active', feature==='calendar');
  document.getElementById('btn-feat-academic').classList.toggle('active', feature==='academic');
  
  document.getElementById('feature-calendar').style.display = (feature==='calendar' ? 'block' : 'none');
  document.getElementById('feature-academic').style.display = (feature==='academic' ? 'block' : 'none');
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
     labelsDiv.innerHTML = '<div style="padding:15px; color:var(--g600);">No programmes match filters.</div>';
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
     labelsDiv.innerHTML = '<div style="padding:15px; color:var(--g600);">No valid timeline sequences found.</div>';
     headerDiv.innerHTML = '';
     bodyDiv.innerHTML = '';
     todayLine.style.display = 'none';
     return;
  }

  minDate.setDate(1);
  maxDate.setMonth(maxDate.getMonth() + 1);
  maxDate.setDate(0);

  var totalDays = Math.round((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1;
  var colWidth = 10; 
  var totalWidth = totalDays * colWidth;

  var curD = new Date(minDate.getTime());
  var months = [];
  while(curD <= maxDate) {
    var m = curD.getMonth();
    var y = curD.getFullYear();
    var daysInM = new Date(y, m + 1, 0).getDate();
    var mWidth = daysInM * colWidth;
    months.push('<div style="width:' + mWidth + 'px; border-right:1px solid var(--g200); padding:4px 8px; font-weight:700; color:var(--g800); flex-shrink:0;">' + curD.toLocaleString('en-us',{month:'long',year:'numeric'}) + '</div>');
    curD.setMonth(curD.getMonth() + 1);
  }
  headerHtml = months.join('');

  var ROW_HEIGHT = 45;

  parsedRows.forEach(function(pr, i) {
    var title = [pr.row.academicYear, pr.row.programme, pr.row.semester, pr.row.intake].filter(Boolean).join(' | ');
    var twText = pr.row.teachingWeeks ? (' &bull; ' + pr.row.teachingWeeks + ' Wks') : '';
    sidebarHtml += '<div style="height:' + ROW_HEIGHT + 'px; border-bottom:1px solid var(--g200); padding:4px 12px; display:flex; flex-direction:column; justify-content:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:0.85rem;" title="' + title + '">' +
      '<strong>' + pr.row.programme + ' ' + pr.row.semester + '</strong>' +
      '<span style="color:var(--g500); font-size:0.75rem;">' + pr.row.intake + twText + '</span>' +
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
       if(cp.indexOf('W')===0) { bg = 'var(--t2)'; lbl = currentPhase; }
       if(cp === 'GW') { bg = '#f59e0b'; lbl = 'Grading'; }
       if(cp === 'AR') { bg = '#8b5cf6'; lbl = 'Assessment'; }
       if(cp === 'RC') { bg = '#ef4444'; lbl = 'Remedial'; }
       if(cp === 'F') { bg = '#dc2626'; lbl = 'Finals'; }
       if(cp === 'EW') { bg = '#10b981'; lbl = 'Extra Wk'; }
       if(cp === 'BREAK' || cp === 'OFF') { bg = 'transparent'; col = 'var(--g500)'; lbl = ''; }
       
       if(cp !== 'BREAK' && cp !== 'OFF') {
         blocksHtml += '<div style="position:absolute; left:' + blockStartPx + 'px; width:' + bWidth + 'px; height:24px; top:' + ((ROW_HEIGHT-24)/2) + 'px; background:' + bg + '; color:' + col + '; border-radius:4px; display:flex; align-items:center; justify-content:center; font-size:0.75rem; font-weight:700; overflow:hidden; white-space:nowrap; box-shadow:0 1px 2px rgba(0,0,0,0.1); border:1px solid rgba(0,0,0,0.1);">' + lbl + '</div>';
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

    bodyHtml += '<div style="height:' + ROW_HEIGHT + 'px; border-bottom:1px solid var(--g200); position:relative; width:' + totalWidth + 'px;">' + blocksHtml + '</div>';
  });

  labelsDiv.innerHTML = sidebarHtml;
  headerDiv.innerHTML = headerHtml;
  bodyDiv.innerHTML = bodyHtml;

  var today = new Date();
  if (today >= minDate && today <= maxDate) {
     var tOffsetDays = Math.round((today - minDate) / (1000 * 60 * 60 * 24));
     var tPx = tOffsetDays * colWidth;
     todayLine.style.left = tPx + 'px';
     todayLine.style.display = 'block';
  } else {
     todayLine.style.display = 'none';
  }

  bodyDiv.style.width = totalWidth + 'px';
  headerDiv.style.width = totalWidth + 'px';
}
