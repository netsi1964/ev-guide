// Artifact-build: kataloget ligger som catalog.json ved siden af siden, så data kan udgives igen uden ny kode.
const res = await fetch('./catalog.json', { cache: 'no-cache' });
if (!res.ok) throw new Error(`Kataloget kunne ikke hentes (${res.status})`);
export default await res.json();
