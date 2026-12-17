import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function exportTimetableToPDF(timetable, sessions, titleSuffix = 'All') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(18);
  doc.setTextColor(67, 56, 202);
  doc.text(`CampusFlow — ${timetable.name}`, 40, 42);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Academic Year: ${timetable.academicYear}   |   Status: ${timetable.status.toUpperCase()}   |   View: ${titleSuffix}   |   Score: ${timetable.scoreBreakdown?.overallScore ?? 0}/100`,
    40,
    60
  );

  const days = timetable.days || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const timeSlots = timetable.timeSlots || [];

  const head = [['Time Slot', ...days]];
  const body = timeSlots.map((slot) => {
    const row = [slot];
    days.forEach((day) => {
      const cellSessions = sessions.filter((s) => s.day === day && s.timeSlot === slot);
      if (cellSessions.length === 0) {
        row.push('—');
      } else {
        row.push(
          cellSessions
            .map(
              (s) =>
                `${s.subjectCode} (${s.sessionType})\n${s.studentGroupName} | ${s.roomNumber}\n${s.facultyName}`
            )
            .join('\n---\n')
        );
      }
    });
    return row;
  });

  autoTable(doc, {
    startY: 78,
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 6,
      valign: 'middle',
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: 255,
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 80, fontStyle: 'bold', fillColor: [248, 250, 252] },
    },
  });

  const safeName = `${timetable.name}-${titleSuffix}`.replace(/[^a-z0-9-_]+/gi, '_');
  doc.save(`${safeName}.pdf`);
}

export function exportTimetableToExcel(timetable, sessions, titleSuffix = 'All') {
  const days = timetable.days || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const timeSlots = timetable.timeSlots || [];

  // Sheet 1: Weekly Matrix
  const matrixRows = timeSlots.map((slot) => {
    const row = { 'Time Slot': slot };
    days.forEach((day) => {
      const cellSessions = sessions.filter((s) => s.day === day && s.timeSlot === slot);
      row[day] =
        cellSessions.length === 0
          ? ''
          : cellSessions
              .map((s) => `${s.subjectCode} (${s.studentGroupName}) - ${s.facultyName} [${s.roomNumber}]`)
              .join(' | ');
    });
    return row;
  });

  // Sheet 2: Detailed Session List
  const detailRows = sessions.map((s) => ({
    Day: s.day,
    'Time Slot': s.timeSlot,
    'Student Group': s.studentGroupName,
    'Subject Code': s.subjectCode,
    'Subject Name': s.subjectName,
    Type: s.sessionType,
    Faculty: s.facultyName,
    Classroom: s.roomNumber,
  }));

  const wb = XLSX.utils.book_new();
  const wsMatrix = XLSX.utils.json_to_sheet(matrixRows);
  const wsDetails = XLSX.utils.json_to_sheet(detailRows);

  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Weekly Grid');
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Session List');

  const safeName = `${timetable.name}-${titleSuffix}`.replace(/[^a-z0-9-_]+/gi, '_');
  XLSX.writeFile(wb, `${safeName}.xlsx`);
}
