// Save text (or a Blob) as a file on this device: an <a download> link, clicked once, removed, and its object URL let go 2 s later.
//   saveText(name, data, type)   name: the file name; data: a string or a Blob; type: the MIME type of a string (a Blob keeps its own)
// (C-1: the same few lines were copied as defaultSave or download in Calendar, To-Do, Schedule, Grocery, Pledge and Training until 2026-12-26.)
export function saveText(name, data, type) {
  const a = document.createElement('a'), url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
