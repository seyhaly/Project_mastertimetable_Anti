var _academicTimelineData = [
  { academicYear: '2025-2026', programme: 'FY', semester: 'S2', startDate: '6/29/2026', timelineSequence: 'W1, W2' },
  { academicYear: '2025-2026', programme: 'Y2', semester: 'S2', startDate: '6/22/2026', timelineSequence: 'W1' }
];

var data = _academicTimelineData;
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
     
     parsedRows.push({
       row: r,
       sDate: sDate,
       eDate: eDate,
       seq: seq
     });
  });

console.log(parsedRows.length);
