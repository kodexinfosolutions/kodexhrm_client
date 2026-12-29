export const exportToCSV = (data, columnsOrFilename = 'export.csv', maybeFilename) => {
  if (!data || !data.length) return;

  const isColumnsMode = Array.isArray(columnsOrFilename);
  const filename = String(isColumnsMode ? (maybeFilename || 'export.csv') : (columnsOrFilename || 'export.csv'));

  let headers;
  let rows;

  if (isColumnsMode) {
    const cols = columnsOrFilename;
    headers = cols.map((c) => `"${String(c.label ?? c.key ?? '').replace(/"/g, '""')}"`);
    rows = data.map((row) =>
      cols
        .map((c) => {
          const val = typeof c.key === 'function' ? c.key(row) : row[c.key];
          return `"${String(val ?? '').replace(/"/g, '""')}"`;
        })
        .join(',')
    );
  } else {
    const keys = Object.keys(data[0]);
    headers = keys;
    rows = data.map((row) =>
      keys
        .map((field) => {
          const val = row[field] ?? '';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    );
  }

  const csvContent =
    'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute(
    'download',
    filename.endsWith('.csv') ? filename : `${filename}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export default exportToCSV;

