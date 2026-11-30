import { useState, useEffect } from "react";
import "./DecayTimers.css";
import { v4 as uuidv4 } from "uuid";

const DECAY_TIMES = {
  Thatch: 4,
  Wood: 8,
  Adobe: 8,
  Stone: 12,
  Greenhouse: 15,
  Metal: 16,
  Tek: 20,
};

const STORAGE_KEY = "decayBases";
const LAST_EXPORT_KEY = "decayBases_lastExport";
const LAST_IMPORT_KEY = "decayBases_lastImport";
const VERSION_KEY = "decayBases_version";

export default function DecayTimers() {
  const [bases, setBases] = useState([]);
  const [nome, setNome] = useState("");
  const [material, setMaterial] = useState("Metal");
  const [diasPersonalizados, setDiasPersonalizados] = useState("");
  const [mapa, setMapa] = useState("");
  const [modalId, setModalId] = useState(null);
  const [editNome, setEditNome] = useState("");
  const [editMaterial, setEditMaterial] = useState("Metal");
  const [editDiasPersonalizados, setEditDiasPersonalizados] = useState("");
  const [editMapa, setEditMapa] = useState("");
  const [filtros, setFiltros] = useState({});
  const [ultimaImportacao, setUltimaImportacao] = useState(null);
  const [jsonOriginal, setJsonOriginal] = useState(null);
  const [versaoSave, setVersaoSave] = useState(0);
  const [confirmacaoImportacao, setConfirmacaoImportacao] = useState(null);
  const [localReady, setLocalReady] = useState(false);
  useEffect(() => {
    const salvas = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const importTime = localStorage.getItem(LAST_IMPORT_KEY);
    const versaoSalva = Number(localStorage.getItem(VERSION_KEY));
    if (salvas) setBases(salvas);
    if (importTime) setUltimaImportacao(new Date(importTime));
    if (Number.isInteger(versaoSalva) && versaoSalva >= 0) setVersaoSave(versaoSalva);
    setJsonOriginal(JSON.stringify(salvas ?? []));
    setLocalReady(true);
  }, []);

  useEffect(() => {
    if (localReady) localStorage.setItem(STORAGE_KEY, JSON.stringify(bases));
  }, [bases, localReady]);

  const dadosAlterados = JSON.stringify(bases) !== jsonOriginal;

  const obterDiasDecay = (base) => {
    if (base.material === "Custom") {
      const dias = Number(base.diasPersonalizados);
      return Number.isFinite(dias) && dias > 0 ? dias : 0;
    }
    return DECAY_TIMES[base.material] || 0;
  };

  const normalizarBasesImportadas = (array) =>
    array.map((b) => ({
      ...b,
      id: b.id || uuidv4(),
      diasPersonalizados:
        b.material === "Custom" && b.diasPersonalizados !== undefined
          ? Number(b.diasPersonalizados)
          : b.diasPersonalizados ?? null,
    }));

  const aplicarImportacao = (json, origem = "JSON") => {
    const array = Array.isArray(json) ? json : json.bases;
    if (!Array.isArray(array)) throw new Error("Invalid format");

    const corrigido = normalizarBasesImportadas(array);
    const versaoImportada =
      !Array.isArray(json) && Number.isInteger(json.versao) && json.versao >= 0
        ? json.versao
        : 0;

    setConfirmacaoImportacao({
      origem,
      bases: corrigido,
      versao: versaoImportada,
      exportedAt:
        !Array.isArray(json) && typeof json.exportedAt === "string"
          ? json.exportedAt
          : null,
    });
    return true;
  };

  const confirmarImportacao = () => {
    if (!confirmacaoImportacao) return;

    const { bases: novasBases, versao, exportedAt } = confirmacaoImportacao;
    const dataImportacao = exportedAt ? new Date(exportedAt) : new Date();

    setBases(novasBases);
    setVersaoSave(versao);
    localStorage.setItem(VERSION_KEY, String(versao));
    setUltimaImportacao(dataImportacao);
    localStorage.setItem(LAST_IMPORT_KEY, dataImportacao.toISOString());
    setJsonOriginal(JSON.stringify(novasBases));
    setConfirmacaoImportacao(null);
  };

  const addBase = () => {
    if (!nome || !mapa) return;

    if (
      material === "Custom" &&
      (!diasPersonalizados || Number(diasPersonalizados) <= 0)
    ) {
      alert("Enter a valid custom decay duration in days.");
      return;
    }
    if (bases.some((b) => b.nome.toLowerCase() === nome.toLowerCase())) {
      alert("A base with this name already exists.");
      return;
    }
    const novaBase = {
      id: uuidv4(),
      nome,
      material,
      diasPersonalizados:
        material === "Custom" ? Number(diasPersonalizados) : null,
      map: mapa,
      ultimaVisita: new Date(),
    };
    const novaLista = [...bases, novaBase];
    setBases(novaLista);
    setNome("");
    setMapa("");
    setMaterial("Metal");
    setDiasPersonalizados("");
  };

  const copiarJson = async () => {
    try {
      const novaVersao = versaoSave + 1;
      const data = {
        versao: novaVersao,
        exportedAt: new Date().toISOString(),
        bases,
      };

      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setVersaoSave(novaVersao);
      localStorage.setItem(VERSION_KEY, String(novaVersao));
      setJsonOriginal(JSON.stringify(bases));
      localStorage.setItem(LAST_EXPORT_KEY, new Date().toISOString());
      alert(`JSON v${novaVersao} copied to clipboard!`);
    } catch {
      alert("Clipboard access failed.");
    }
  };

  const colarJson = async () => {
    try {
      const texto = await navigator.clipboard.readText();
      const json = JSON.parse(texto);
      aplicarImportacao(json, "clipboard");
    } catch {
      alert("Could not paste JSON");
    }
  };

  const resetarBase = (id) => {
    const novaLista = bases.map((base) =>
      base.id === id ? { ...base, ultimaVisita: new Date() } : base
    );
    setBases(novaLista);
  };

  const abrirEdicao = (id) => {
    const base = bases.find((b) => b.id === id);
    if (base) {
      setEditNome(base.nome);
      setEditMaterial(base.material);
      setEditDiasPersonalizados(base.diasPersonalizados ?? "");
      setEditMapa(base.map);
      setModalId(id);
    }
  };

  const salvarEdicao = () => {
    if (
      editMaterial === "Custom" &&
      (!editDiasPersonalizados || Number(editDiasPersonalizados) <= 0)
    ) {
      alert("Enter a valid custom decay duration in days.");
      return;
    }

    if (
      bases.some(
        (b) => b.nome.toLowerCase() === editNome.toLowerCase() && b.id !== modalId
      )
    ) {
      alert("A base with this name already exists.");
      return;
    }
    const novaLista = bases.map((base) =>
      base.id === modalId
        ? {
            ...base,
            nome: editNome,
            material: editMaterial,
            diasPersonalizados:
              editMaterial === "Custom"
                ? Number(editDiasPersonalizados)
                : null,
            map: editMapa,
          }
        : base
    );
    setBases(novaLista);
    setModalId(null);
  };

  const excluirBase = (id) => {
    if (confirm("Delete this base?")) {
      const novaLista = bases.filter((base) => base.id !== id);
      setBases(novaLista);
    }
  };

  const toggleMapa = (map) => {
    setFiltros((prev) => ({
      ...prev,
      [map]: !(prev[map] ?? true),
    }));
  };

  const mostrarTodos = () => {
    const novo = {};
    mapasUnicos.forEach((m) => (novo[m] = true));
    setFiltros(novo);
  };

  const esconderTodos = () => {
    const novo = {};
    mapasUnicos.forEach((m) => (novo[m] = false));
    setFiltros(novo);
  };

  const calcularTempoRestanteMs = (base) => {
    const dias = obterDiasDecay(base);
    const msPassados = new Date() - new Date(base.ultimaVisita);
    return dias * 24 * 60 * 60 * 1000 - msPassados;
  };

  const calcularTempoRestante = (base) => {
    const msRestantes = calcularTempoRestanteMs(base);
    if (msRestantes <= 0) return { texto: "⚠️ Expired", cor: "crimson" };
    const totalHoras = Math.floor(msRestantes / (1000 * 60 * 60));
    const diasRestantes = Math.floor(totalHoras / 24);
    const horasRestantes = totalHoras % 24;
    const cor = msRestantes < 24 * 60 * 60 * 1000 ? "var(--cor-laranja)" : "inherit";
    return { texto: `${diasRestantes}d ${horasRestantes}h`, cor };
  };

  const mapasUnicos = [...new Set(bases.map((b) => b.map))];
  const filtradas = bases.filter((b) => filtros[b.map] ?? true);
  const basesOrdenadas = [...filtradas].sort(
    (a, b) => calcularTempoRestanteMs(a) - calcularTempoRestanteMs(b)
  );

  return (
    <div className="conversor-container">
      <h1>⏳ Decay Timers</h1>

      {/* Formulário */}
      <section className="ferramenta" >
        <h2>Add base</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {Object.keys(DECAY_TIMES).map((mat) => (
              <label key={mat} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <input
                  type="radio"
                  name="material"
                  value={mat}
                  checked={material === mat}
                  onChange={() => setMaterial(mat)}
                />
                {mat} ({DECAY_TIMES[mat]}d)
              </label>
            ))}
            <label style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
              <input
                type="radio"
                name="material"
                value="Custom"
                checked={material === "Custom"}
                onChange={() => setMaterial("Custom")}
              />
              Custom
            </label>

            {material === "Custom" && (
              <label style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  className="input-text"
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={diasPersonalizados}
                  onChange={(e) => setDiasPersonalizados(e.target.value)}
                  placeholder="Days"
                  style={{ width: "85px" }}
                />
                days
              </label>
            )}
          </div>
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
            <input
              className="input-text"
              placeholder="Base name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              style={{ flexGrow: 1 }}
            />
            <input
              className="input-text"
              placeholder="Map ID"
              value={mapa}
              onChange={(e) => setMapa(e.target.value)}
              style={{ width: "100px" }}
            />
            <button onClick={addBase}>Add</button>
          </div>
        </div>
      </section>

      <section className="ferramenta">
                <div className="div-filtros">
          <h2>Filters</h2>
          <div className="item-grid">
            {mapasUnicos.map((m) => (
              <button
                key={m}
                onClick={() => toggleMapa(m)}
                className={filtros[m] === false ? "filtro-mapa-inativo" : "filtro-mapa-ativo"}
                aria-pressed={filtros[m] !== false}
                title={filtros[m] === false ? `Show map ${m}` : `Hide map ${m}`}
              >
                {m}
              </button>
            ))}
            <button onClick={mostrarTodos}>Show all</button>
            <button onClick={esconderTodos}>Hide all</button>
          </div>
        </div>
      </section>

      {/* Tabela de Bases */}
      {basesOrdenadas.length > 0 && (
        <section className="ferramenta">
          <h2>Registered bases</h2>
          <table>
            <thead>
              <tr>
                <th>Map</th>
                <th>Name</th>
                <th>Material</th>
                <th>Last visit</th>
                <th>Time remaining</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {basesOrdenadas.map((base) => {
                const tempo = calcularTempoRestante(base);
                return (
                  <tr key={base.id}>
                    <td>{base.map}</td>
                    <td>{base.nome}</td>
                    <td>
                      {base.material === "Custom"
                        ? `Custom (${obterDiasDecay(base)}d)`
                        : base.material}
                    </td>
                    <td>{new Date(base.ultimaVisita).toLocaleString()}</td>
                    <td style={{ color: tempo.cor }}>{tempo.texto}</td>
                    <td>
                      <button onClick={() => resetarBase(base.id)}>🏠</button>
                      <button onClick={() => abrirEdicao(base.id)}>✏️</button>
                      <button onClick={() => excluirBase(base.id)}>🗑️</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Import / Export + Filters */}
      <section className="ferramenta" style={{ display: "flex", gap: "2rem", flexWrap: "wrap"}}>
        <div className="div-importacoes">
          <h2>Import / Export</h2>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            
            
            <button
              onClick={copiarJson}
              title="Copy JSON to clipboard"
              className={dadosAlterados ? "pulsar" : ""}
            >
              📋
            </button>
            <button onClick={colarJson} title="Paste JSON from clipboard">📥</button>
            
            
          </div>
          <div className="decay-save-info">
            <div>
              <span>Last import</span>
              <strong>{ultimaImportacao?.toLocaleString() || "—"}</strong>
            </div>
            <div>
              <span>Version</span>
              <strong>v{versaoSave}</strong>
            </div>
          </div>
        </div>


      </section>

      {confirmacaoImportacao && (
        <div
          className="modal-config"
          onMouseDown={() => setConfirmacaoImportacao(null)}
        >
          <div
            className="modal-content decay-confirm-modal"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <span className="decay-modal-eyebrow">IMPORT SAVE</span>
            <h2>Load data from {confirmacaoImportacao.origem}?</h2>
            <p>
              Current data will be replaced by this save.
            </p>

            <div className="decay-import-summary">
              <div>
                <span>Bases</span>
                <strong>{confirmacaoImportacao.bases.length}</strong>
              </div>
              <div>
                <span>Version</span>
                <strong>v{confirmacaoImportacao.versao}</strong>
              </div>
              <div>
                <span>Source</span>
                <strong>{confirmacaoImportacao.origem}</strong>
              </div>
            </div>

            <div className="decay-modal-actions">
              <button onClick={() => setConfirmacaoImportacao(null)}>
                Cancel
              </button>
              <button className="decay-btn-primary" onClick={confirmarImportacao}>
                Load data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {modalId !== null && (
        <div className="modal-config">
          <div className="modal-content">
            <h2>Edit base</h2>
            <input
              className="input-text"
              value={editNome}
              onChange={(e) => setEditNome(e.target.value)}
              placeholder="Name"
            />
            <input
              className="input-text"
              value={editMapa}
              onChange={(e) => setEditMapa(e.target.value)}
              placeholder="Map ID"
            />
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {Object.keys(DECAY_TIMES).map((mat) => (
                <label key={mat} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="editMaterial"
                    value={mat}
                    checked={editMaterial === mat}
                    onChange={() => setEditMaterial(mat)}
                  />
                  {mat} ({DECAY_TIMES[mat]}d)
                </label>
              ))}
              <label style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <input
                  type="radio"
                  name="editMaterial"
                  value="Custom"
                  checked={editMaterial === "Custom"}
                  onChange={() => setEditMaterial("Custom")}
                />
                Custom
              </label>

              {editMaterial === "Custom" && (
                <label style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <input
                    className="input-text"
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={editDiasPersonalizados}
                    onChange={(e) => setEditDiasPersonalizados(e.target.value)}
                    placeholder="Days"
                    style={{ width: "85px" }}
                  />
                  days
                </label>
              )}
            </div>
            <div style={{ display: "flex", gap: "1rem" }}>
              <button onClick={salvarEdicao}>Save</button>
              <button onClick={() => setModalId(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
