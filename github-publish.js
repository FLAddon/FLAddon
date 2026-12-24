'use strict';
(() => {
  const apiRoot = 'https://api.github.com/repos/FLAddon/FLAddon';
  const refPath = '/git/ref/heads/main';
  const updatePath = '/git/refs/heads/main';
  const mapPath = 'data/map.json';
  const assetPath = /^assets\/images\/[a-z0-9][a-z0-9-]{0,63}\/[1-9][0-9]*\.png$/;
  const shaPattern = /^[a-f0-9]{40}$/i;
  const normalizeLines = text => text.replace(/\r\n?/g, '\n');

  function failure(code, message, status) {
    const error = new Error(message);
    error.code = code;
    if (status !== undefined) error.status = status;
    return error;
  }

  function sha(value) {
    if (typeof value !== 'string' || !shaPattern.test(value)) {
      throw failure('API', 'GitHub zwrócił nieprawidłowy identyfikator obiektu.');
    }
    return value;
  }

  async function toBase64(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    // Join binary chunks before encoding so Base64 padding appears only at the end.
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 16384) {
      chunks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
    }
    return btoa(chunks.join(''));
  }

  // Resolves only once main points to the new commit: {sha, url}.
  // Rejects with a localized Error, plus .code and (for HTTP errors) .status.
  // No token is kept outside this call or included in errors/return values.
  window.publishFLAddon = async function publishFLAddon({ token, baseText, jsonText, images = new Map() } = {}) {
    if (typeof token !== 'string' || !/^[\x21-\x7e]+$/.test(token.trim())) {
      throw failure('INPUT', 'Podaj poprawny token GitHuba.');
    }
    if (typeof baseText !== 'string' || typeof jsonText !== 'string') {
      throw failure('INPUT', 'Brakuje tekstu mapy lub jej wczytanej wersji.');
    }
    try { JSON.parse(jsonText); } catch {
      throw failure('INPUT', 'Nowa mapa nie jest poprawnym plikiem JSON.');
    }
    if (!images || typeof images[Symbol.iterator] !== 'function') {
      throw failure('INPUT', 'Nieprawidłowa lista zmian zdjęć.');
    }
    const changes = new Map();
    for (const entry of images) {
      if (!Array.isArray(entry) || entry.length !== 2) {
        throw failure('INPUT', 'Nieprawidłowy wpis zmiany zdjęcia.');
      }
      const [path, file] = entry;
      if (typeof path !== 'string' || !assetPath.test(path) || changes.has(path) ||
          (file !== null && !(file instanceof Blob))) {
        throw failure('INPUT', 'Nieprawidłowa lub powtórzona ścieżka albo zdjęcie.');
      }
      changes.set(path, file);
    }

    async function request(path, { method = 'GET', body, raw = false } = {}) {
      const isUpdate = method === 'PATCH';
      let response;
      try {
        response = await fetch(apiRoot + path, {
          method,
          cache: 'no-store',
          credentials: 'omit',
          redirect: 'error',
          headers: {
            Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
            Authorization: `Bearer ${token.trim()}`,
            'X-GitHub-Api-Version': '2022-11-28',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) })
        });
      } catch {
        if (isUpdate) throw failure('UNCERTAIN', 'Nie udało się potwierdzić publikacji. Sprawdź gałąź main na GitHubie przed ponowieniem.');
        throw failure('NETWORK', 'Nie udało się połączyć z GitHubem.');
      }
      if (!response.ok) {
        const status = response.status;
        if (isUpdate && status >= 500) {
          throw failure('UNCERTAIN', 'Nie udało się potwierdzić publikacji. Sprawdź gałąź main na GitHubie przed ponowieniem.', status);
        }
        if (isUpdate && status === 409) {
          throw failure('CONFLICT', 'Gałąź main zmieniła się podczas publikacji. Wczytaj najnowszą mapę przed ponowieniem.', status);
        }
        if (isUpdate && status === 422) {
          throw failure('REF_REJECTED', 'GitHub odrzucił aktualizację gałęzi main. Mogła się zmienić lub mieć reguły blokujące zapis.', status);
        }
        if (status === 401 || status === 403 || status === 404) {
          throw failure('API', `GitHub nie zezwolił na dostęp albo nie znalazł zasobu (HTTP ${status}). Sprawdź token, uprawnienia i repozytorium.`, status);
        }
        throw failure('API', `GitHub odrzucił żądanie (HTTP ${status}).`, status);
      }
      try {
        if (raw) return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await response.arrayBuffer());
        return await response.json();
      } catch {
        if (isUpdate) throw failure('UNCERTAIN', 'Nie udało się potwierdzić publikacji. Sprawdź gałąź main na GitHubie przed ponowieniem.');
        throw failure('API', 'Nie udało się odczytać odpowiedzi GitHuba.');
      }
    }

    const tip = sha((await request(refPath))?.object?.sha);
    const remoteText = await request(`/contents/${mapPath}?ref=${tip}`, { raw: true });
    if (normalizeLines(remoteText) !== normalizeLines(baseText)) {
      throw failure('CONFLICT', 'Mapa na GitHubie zmieniła się od chwili wczytania. Nie opublikowano szkicu.');
    }
    const baseTree = sha((await request(`/git/commits/${tip}`))?.tree?.sha);

    // GitHub rejects a tree request that deletes a nonexistent file. Walk only
    // the affected directories, using tree SHAs pinned to the same base commit.
    const trees = new Map();
    async function existingImage(path) {
      let tree = baseTree;
      const segments = path.split('/');
      for (let i = 0; i < segments.length; i++) {
        if (!trees.has(tree)) {
          const result = await request(`/git/trees/${tree}`);
          if (result?.truncated || !Array.isArray(result?.tree)) {
            throw failure('API', 'Nie można bezpiecznie sprawdzić zdjęć do usunięcia na GitHubie.');
          }
          trees.set(tree, new Map(result.tree.map(entry => [entry.path, entry])));
        }
        const entry = trees.get(tree).get(segments[i]);
        if (!entry) return false;
        if (i === segments.length - 1 && entry.type === 'blob' && entry.mode === '100644') return true;
        if (i === segments.length - 1 || entry.type !== 'tree') {
          throw failure('API', 'Ścieżka zdjęcia w repozytorium nie prowadzi do zwykłego pliku PNG.');
        }
        tree = sha(entry.sha);
      }
      return false;
    }

    const fileEntry = (path, blobSha) => ({ path, mode: '100644', type: 'blob', sha: blobSha });
    const entries = [];
    for (const [path, file] of changes) {
      if (file === null && await existingImage(path)) entries.push(fileEntry(path, null));
    }
    async function createBlob(content, encoding) {
      return sha((await request('/git/blobs', { method: 'POST', body: { content, encoding } }))?.sha);
    }
    entries.push(fileEntry(mapPath, await createBlob(jsonText, 'utf-8')));
    for (const [path, file] of changes) {
      if (file !== null) entries.push(fileEntry(path, await createBlob(await toBase64(file), 'base64')));
    }
    const tree = sha((await request('/git/trees', {
      method: 'POST', body: { base_tree: baseTree, tree: entries }
    }))?.sha);
    const commit = sha((await request('/git/commits', {
      method: 'POST', body: { message: 'Map update', tree, parents: [tip] }
    }))?.sha);
    const updated = await request(updatePath, { method: 'PATCH', body: { sha: commit, force: false } });
    if (updated?.object?.sha !== commit) {
      throw failure('UNCERTAIN', 'Nie udało się potwierdzić publikacji. Sprawdź gałąź main na GitHubie przed ponowieniem.');
    }
    return { sha: commit, url: `https://github.com/FLAddon/FLAddon/commit/${commit}` };
  };
})();
