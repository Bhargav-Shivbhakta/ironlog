// Runs before the first paint, in the head of every landing page: scripting is on (.js), and the visitor's motion setting (.rm).
// The sections' CSS shows the still, complete version without .js or with .rm.
(function (d) { var h = d.documentElement; h.classList.add('js'); if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('rm'); })(document);
