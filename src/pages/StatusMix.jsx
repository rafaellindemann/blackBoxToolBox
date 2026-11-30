import { useEffect, useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import "./StatusMix.css";

const STORAGE_KEY = "statusMixState";

const STATUS = [
  { key: "vida", label: "Health" },
  { key: "dano", label: "Melee" },
  { key: "estamina", label: "Stamina" },
  { key: "velocidade", label: "Speed" },
  { key: "peso", label: "Weight" },
  { key: "oxigenio", label: "Oxygen" },
  { key: "comida", label: "Food" },
];

const FORM_VAZIO = {
  especie: "",
  nome: "",
  genero: "Male",
  vida: "",
  dano: "",
  estamina: "",
  velocidade: "",
  peso: "",
  oxigenio: "",
  comida: "",
};

const normalizarNumero = (valor) => {
  if (valor === "" || valor === null || valor === undefined) return null;
  const numero = Number(String(valor).replace(",", "."));
  return Number.isFinite(numero) ? numero : null;
};

const formatarStatus = (valor) => {
  if (valor === null || valor === undefined) return "—";
  return Number.isInteger(valor)
    ? valor.toLocaleString("en-US")
    : valor.toLocaleString("en-US", { maximumFractionDigits: 2 });
};

const calcularNivel = (dino) =>
  STATUS.reduce((soma, { key }) => soma + (normalizarNumero(dino[key]) ?? 0), 0) + 1;

export default function StatusMix() {
  const [especies, setEspecies] = useState([]);
  const [dinos, setDinos] = useState([]);
  const [form, setForm] = useState(FORM_VAZIO);
  const [especieFiltro, setEspecieFiltro] = useState("");
  const [modalEspecie, setModalEspecie] = useState(false);
  const [novaEspecie, setNovaEspecie] = useState("");
  const [editandoId, setEditandoId] = useState(null);
  const [versaoSave, setVersaoSave] = useState(0);
  const [dataSaveCarregado, setDataSaveCarregado] = useState(null);
  const [dataUltimaAlteracao, setDataUltimaAlteracao] = useState(null);
  const [carregamentoInicialConcluido, setCarregamentoInicialConcluido] = useState(false);
  const [confirmacaoImportacao, setConfirmacaoImportacao] = useState(null);

  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!salvo) return;

      const especiesSalvas = Array.isArray(salvo.especies) ? salvo.especies : [];
      const dinosSalvos = Array.isArray(salvo.dinos) ? salvo.dinos : [];

      setEspecies(especiesSalvas);
      setDinos(dinosSalvos);
      setVersaoSave(Number.isInteger(salvo.versaoSave) ? salvo.versaoSave : 0);
      setDataSaveCarregado(salvo.dataSaveCarregado || null);
      setDataUltimaAlteracao(salvo.dataUltimaAlteracao || null);

      const primeira = salvo.especieFiltro || especiesSalvas[0] || "";
      setEspecieFiltro(primeira);
      setForm((prev) => ({ ...prev, especie: especiesSalvas[0] || "" }));
    } catch {
      console.warn("Could not load Status Mix data.");
    } finally {
      setCarregamentoInicialConcluido(true);
    }
  }, []);

  useEffect(() => {
    if (!carregamentoInicialConcluido) return;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        especies,
        dinos,
        especieFiltro,
        versaoSave,
        dataSaveCarregado,
        dataUltimaAlteracao,
      })
    );
  }, [
    especies,
    dinos,
    especieFiltro,
    versaoSave,
    dataSaveCarregado,
    dataUltimaAlteracao,
    carregamentoInicialConcluido,
  ]);

  useEffect(() => {
    if (!form.especie && especies.length > 0) {
      setForm((prev) => ({ ...prev, especie: especies[0] }));
    }
    if (!especieFiltro && especies.length > 0) {
      setEspecieFiltro(especies[0]);
    }
  }, [especies, form.especie, especieFiltro]);

  const dinosFiltrados = useMemo(
    () => dinos.filter((dino) => dino.especie === especieFiltro),
    [dinos, especieFiltro]
  );

  const melhoresStatus = useMemo(() => {
    const resultado = {};

    STATUS.forEach(({ key }) => {
      const valoresValidos = dinosFiltrados
        .map((dino) => ({ dino, valor: normalizarNumero(dino[key]) }))
        .filter(({ valor }) => valor !== null);

      if (valoresValidos.length === 0) {
        resultado[key] = { valor: null, dinos: [] };
        return;
      }

      const maior = Math.max(...valoresValidos.map(({ valor }) => valor));
      resultado[key] = {
        valor: maior,
        dinos: valoresValidos
          .filter(({ valor }) => valor === maior)
          .map(({ dino }) => dino.nome),
      };
    });

    return resultado;
  }, [dinosFiltrados]);

  const nivelPerfeito = useMemo(
    () =>
      STATUS.reduce(
        (soma, { key }) => soma + (melhoresStatus[key]?.valor ?? 0),
        0
      ) + 1,
    [melhoresStatus]
  );

  const nivelForm = useMemo(() => {
    const preenchidos = STATUS.every(
      ({ key }) => form[key] !== "" && normalizarNumero(form[key]) !== null
    );
    return preenchidos ? calcularNivel(form) : null;
  }, [form]);

  const alterarForm = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const marcarAlteracao = () => {
    setDataUltimaAlteracao(new Date().toISOString());
  };

  const formatarData = (data) => {
    if (!data) return "—";
    const parsed = new Date(data);
    return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString("en-US");
  };

  const limparForm = (especie = form.especie) => {
    setForm({ ...FORM_VAZIO, especie });
    setEditandoId(null);
  };

  const salvarDino = () => {
    if (!form.especie || !form.nome.trim()) {
      alert("Enter the species and dino name.");
      return;
    }

    const statsInvalidos = STATUS.some(
      ({ key }) => form[key] === "" || normalizarNumero(form[key]) === null
    );

    if (statsInvalidos) {
      alert("Enter numeric values for all seven stats.");
      return;
    }

    const statsNormalizados = STATUS.reduce(
      (acc, { key }) => ({ ...acc, [key]: normalizarNumero(form[key]) }),
      {}
    );

    const dados = {
      ...form,
      nome: form.nome.trim(),
      ...statsNormalizados,
      nivel: calcularNivel(statsNormalizados),
    };

    if (editandoId) {
      setDinos((prev) =>
        prev.map((dino) => (dino.id === editandoId ? { ...dino, ...dados } : dino))
      );
    } else {
      setDinos((prev) => [...prev, { id: uuidv4(), ...dados }]);
    }

    marcarAlteracao();
    setEspecieFiltro(form.especie);
    limparForm(form.especie);
  };

  const editarDino = (dino) => {
    setForm({
      especie: dino.especie,
      nome: dino.nome,
      genero: dino.genero,
      ...STATUS.reduce((acc, { key }) => ({ ...acc, [key]: dino[key] }), {}),
    });
    setEditandoId(dino.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const excluirDino = (id) => {
    if (!confirm("Delete this dino from Status Mix?")) return;
    setDinos((prev) => prev.filter((dino) => dino.id !== id));
    marcarAlteracao();
    if (editandoId === id) limparForm();
  };

  const adicionarEspecie = () => {
    const nome = novaEspecie.trim();
    if (!nome) return;

    const jaExiste = especies.some(
      (especie) => especie.toLowerCase() === nome.toLowerCase()
    );

    if (jaExiste) {
      alert("This species already exists.");
      return;
    }

    const novasEspecies = [...especies, nome].sort((a, b) =>
      a.localeCompare(b, "en-US")
    );

    setEspecies(novasEspecies);
    marcarAlteracao();
    setForm((prev) => ({ ...prev, especie: nome }));
    setEspecieFiltro(nome);
    setNovaEspecie("");
    setModalEspecie(false);
  };

  const removerEspecie = () => {
    if (!especieFiltro) return;
    const temDinos = dinos.some((dino) => dino.especie === especieFiltro);

    if (temDinos) {
      alert("Delete the dinos of this species first.");
      return;
    }

    if (!confirm(`Remove species ${especieFiltro}?`)) return;

    const novas = especies.filter((especie) => especie !== especieFiltro);
    setEspecies(novas);
    marcarAlteracao();
    setEspecieFiltro(novas[0] || "");
    setForm((prev) => ({ ...prev, especie: novas[0] || "" }));
  };

  const exportarJsonClipboard = async () => {
    const novaVersao = versaoSave + 1;
    const agora = new Date().toISOString();

    const dados = {
      versao: novaVersao,
      exportedAt: agora,
      ultimaAlteracao: dataUltimaAlteracao,
      especies,
      dinos,
      especieFiltro,
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(dados, null, 2));
      setVersaoSave(novaVersao);
      setDataSaveCarregado(agora);
      setDataUltimaAlteracao(null);
      alert(`JSON v${novaVersao} Status Mix copied to clipboard!`);
    } catch {
      alert("Clipboard access failed. Check browser permissions.");
    }
  };

  const aplicarDadosImportados = (dados, origem = "JSON") => {
    if (!dados || !Array.isArray(dados.especies) || !Array.isArray(dados.dinos)) throw new Error("Invalid format");
    const especiesImportadas = dados.especies.filter((e) => typeof e === "string" && e.trim()).map((e) => e.trim());
    const dinosImportados = dados.dinos.map((dino) => {
      if (!dino || typeof dino !== "object" || typeof dino.especie !== "string" || typeof dino.nome !== "string") throw new Error("Invalid dino");
      const stats = STATUS.reduce((acc, { key }) => { const valor = normalizarNumero(dino[key]); if (valor === null) throw new Error(`Invalid stat: ${key}`); acc[key] = valor; return acc; }, {});
      return { ...dino, id: dino.id || uuidv4(), especie: dino.especie.trim(), nome: dino.nome.trim(), genero: dino.genero === "Female" ? "Female" : "Male", ...stats, nivel: calcularNivel(stats) };
    });
    const especiesFinais = [...new Set([...especiesImportadas, ...dinosImportados.map((d) => d.especie)])].sort((a,b) => a.localeCompare(b,"en-US"));
    const filtroImportado = typeof dados.especieFiltro === "string" && especiesFinais.includes(dados.especieFiltro) ? dados.especieFiltro : especiesFinais[0] || "";
    const versaoImportada = Number.isInteger(dados.versao) && dados.versao >= 0 ? dados.versao : 0;
    setConfirmacaoImportacao({ origem, especies: especiesFinais, dinos: dinosImportados, especieFiltro: filtroImportado, versao: versaoImportada, exportedAt: typeof dados.exportedAt === "string" ? dados.exportedAt : null });
    return true;
  };

  const confirmarImportacao = () => {
    if (!confirmacaoImportacao) return;
    const { especies: ei, dinos: di, especieFiltro: fi, versao, exportedAt } = confirmacaoImportacao;
    setEspecies(ei); setDinos(di); setEspecieFiltro(fi); setForm({ ...FORM_VAZIO, especie: fi }); setEditandoId(null); setVersaoSave(versao); setDataSaveCarregado(exportedAt); setDataUltimaAlteracao(null); setConfirmacaoImportacao(null);
  };

  const importarJsonClipboard = async () => {
    try {
      const texto = await navigator.clipboard.readText();
      const dados = JSON.parse(texto);
      aplicarDadosImportados(dados, "clipboard");
    } catch {
      alert("Import failed. Clipboard does not contain valid Status Mix JSON.");
    }
  };

  const moverDino = (id, direcao) => {
    setDinos((prev) => {
      const indicesDaEspecie = prev
        .map((dino, index) => (dino.especie === especieFiltro ? index : -1))
        .filter((index) => index !== -1);

      const posicaoNaEspecie = indicesDaEspecie.findIndex(
        (index) => prev[index].id === id
      );
      const novaPosicao = posicaoNaEspecie + direcao;

      if (
        posicaoNaEspecie === -1 ||
        novaPosicao < 0 ||
        novaPosicao >= indicesDaEspecie.length
      ) {
        return prev;
      }

      const indexAtual = indicesDaEspecie[posicaoNaEspecie];
      const indexDestino = indicesDaEspecie[novaPosicao];
      const novaLista = [...prev];

      [novaLista[indexAtual], novaLista[indexDestino]] = [
        novaLista[indexDestino],
        novaLista[indexAtual],
      ];

      return novaLista;
    });
    marcarAlteracao();
  };

  const ehMelhorStatus = (dino, key) => {
    const melhor = melhoresStatus[key]?.valor;
    const valor = normalizarNumero(dino[key]);
    return melhor !== null && valor === melhor;
  };

  return (
    <div className="statusmix-container">
      <div className="statusmix-header">
        <div>
          <h1>🧬 Status Mix</h1>
          <p>
            Register your dinos and discover the ideal stat combination for each species.
          </p>
        </div>
      </div>

      <section className="statusmix-card cadastro-card">
        <div className="section-title-row">
          <div>
            <h2>{editandoId ? "Edit dino" : "Add dino"}</h2>
            <p>Use the values you track in your breeding line.</p>
          </div>
          {editandoId && (
            <button className="btn-secundario" onClick={() => limparForm()}>
              Cancel editing
            </button>
          )}
        </div>

        <div className="cadastro-grid cadastro-identidade">
          <label>
            <span>Species</span>
            <div className="species-picker">
              <select
                value={form.especie}
                onChange={(e) => alterarForm("especie", e.target.value)}
              >
                <option value="">Select...</option>
                {especies.map((especie) => (
                  <option key={especie} value={especie}>
                    {especie}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-plus"
                title="Add species"
                onClick={() => setModalEspecie(true)}
              >
                +
              </button>
            </div>
          </label>

          <label>
            <span>Name</span>
            <input
              value={form.nome}
              onChange={(e) => alterarForm("nome", e.target.value)}
              placeholder="e.g. Thor"
            />
          </label>

          <label>
            <span>Gender</span>
            <select
              value={form.genero}
              onChange={(e) => alterarForm("genero", e.target.value)}
            >
              <option>Male</option>
              <option>Female</option>
            </select>
          </label>
        </div>

        <div className="stats-form-grid">
          {STATUS.map(({ key, label }) => (
            <label key={key}>
              <span>{label}</span>
              <input
                type="number"
                step="any"
                min="0"
                value={form[key]}
                onChange={(e) => alterarForm(key, e.target.value)}
                placeholder="0"
              />
            </label>
          ))}
        </div>

        <div className="nivel-preview">
          <span>Calculated level</span>
          <strong>{nivelForm === null ? "—" : formatarStatus(nivelForm)}</strong>
          <small>Sum of seven stats + 1</small>
        </div>

        <div className="form-actions">
          <button className="btn-principal" onClick={salvarDino}>
            {editandoId ? "Save changes" : "Add dino"}
          </button>
        </div>
      </section>

      <section className="statusmix-card filtro-card">
        <div className="section-title-row">
          <div>
            <h2>Mix by species</h2>
            <p>Choose a species to find the best available combination.</p>
          </div>
          <div className="filter-controls">
            <select
              value={especieFiltro}
              onChange={(e) => setEspecieFiltro(e.target.value)}
            >
              <option value="">Select a species...</option>
              {especies.map((especie) => (
                <option key={especie} value={especie}>
                  {especie}
                </option>
              ))}
            </select>
            <button
              className="btn-icone-perigo"
              onClick={removerEspecie}
              title="Remove empty species"
              disabled={!especieFiltro}
            >
              🗑️
            </button>
          </div>
        </div>
      </section>



      {especieFiltro && dinosFiltrados.length > 0 && (
        <>
          <section className="statusmix-card perfect-card">
            <div className="perfect-heading">
              <div>
                <span className="eyebrow">BEST AVAILABLE COMBINATION</span>
                <h2>🏆 {especieFiltro} perfeito</h2>
              </div>
              <div className="perfect-count">
                {dinosFiltrados.length} dino{dinosFiltrados.length !== 1 ? "s" : ""} analyzed
              </div>
            </div>

            <div className="perfect-stats-grid">
              <article className="perfect-stat perfect-level">
                <span className="perfect-label">Level</span>
                <strong>{formatarStatus(nivelPerfeito)}</strong>
                <small>Sum of best stats + 1</small>
              </article>
              {STATUS.map(({ key, label }) => {
                const melhor = melhoresStatus[key];
                return (
                  <article className="perfect-stat" key={key}>
                    <span className="perfect-label">{label}</span>
                    <strong>{formatarStatus(melhor.valor)}</strong>
                    <small title={melhor.dinos.join(", ")}>
                      {melhor.dinos.length > 0 ? melhor.dinos.join(" • ") : "No data"}
                    </small>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="statusmix-card lista-card">
            <div className="section-title-row">
              <div>
                <h2>Registered dinos</h2>
                <p>Highlighted stats contribute to the perfect dino.</p>
              </div>
            </div>

            <div className="table-wrap">
              <table className="statusmix-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Gender</th>
                    <th>Level</th>
                    {STATUS.map(({ key, label }) => (
                      <th key={key}>{label}</th>
                    ))}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dinosFiltrados.map((dino, index) => (
                    <tr key={dino.id}>
                      <td className="dino-name">{dino.nome}</td>
                      <td>{dino.genero}</td>
                      <td className="dino-level">{formatarStatus(calcularNivel(dino))}</td>
                      {STATUS.map(({ key }) => (
                        <td
                          key={key}
                          className={ehMelhorStatus(dino, key) ? "stat-winner" : ""}
                          title={
                            ehMelhorStatus(dino, key)
                              ? "This stat contributes to the perfect dino"
                              : undefined
                          }
                        >
                          {formatarStatus(normalizarNumero(dino[key]))}
                          {ehMelhorStatus(dino, key) && <span className="winner-mark">★</span>}
                        </td>
                      ))}
                      <td>
                        <div className="row-actions">
                          <button
                            onClick={() => moverDino(dino.id, -1)}
                            title="Move up"
                            disabled={index === 0}
                          >
                            ↑
                          </button>
                          <button
                            onClick={() => moverDino(dino.id, 1)}
                            title="Move down"
                            disabled={index === dinosFiltrados.length - 1}
                          >
                            ↓
                          </button>
                          <button onClick={() => editarDino(dino)} title="Edit">
                            ✏️
                          </button>
                          <button onClick={() => excluirDino(dino.id)} title="Delete">
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {especieFiltro && dinosFiltrados.length === 0 && (
        <section className="statusmix-card empty-state">
          <span>🦖</span>
          <h2>No dinos yet</h2>
          <p>Add a {especieFiltro} above to start your mix.</p>
        </section>
      )}

      {!especieFiltro && (
        <section className="statusmix-card empty-state">
          <span>🧬</span>
          <h2>Create your first species</h2>
          <p>Use the + button to start your collection.</p>
        </section>
      )}

      {confirmacaoImportacao && (
        <div className="statusmix-modal-backdrop" onMouseDown={() => setConfirmacaoImportacao(null)}>
          <div className="statusmix-modal statusmix-import-modal" onMouseDown={(e) => e.stopPropagation()}>
            <span className="statusmix-modal-eyebrow">IMPORT SAVE</span>
            <h2>Load data from {confirmacaoImportacao.origem}?</h2>
            <p>Current Status Mix data will be replaced by this save.</p>
            <div className="statusmix-import-summary">
              <div><span>Dinos</span><strong>{confirmacaoImportacao.dinos.length}</strong></div>
              <div><span>Species</span><strong>{confirmacaoImportacao.especies.length}</strong></div>
              <div><span>Version</span><strong>v{confirmacaoImportacao.versao}</strong></div>
              <div><span>Source</span><strong>{confirmacaoImportacao.origem}</strong></div>
            </div>
            <div className="modal-actions">
              <button className="btn-secundario" onClick={() => setConfirmacaoImportacao(null)}>Cancel</button>
              <button className="btn-principal" onClick={confirmarImportacao}>Load data</button>
            </div>
          </div>
        </div>
      )}

      {modalEspecie && (
        <div className="statusmix-modal-backdrop" onMouseDown={() => setModalEspecie(false)}>
          <div className="statusmix-modal" onMouseDown={(e) => e.stopPropagation()}>
            <h2>New species</h2>
            <p>It will be available in the form and filter.</p>
            <input
              autoFocus
              value={novaEspecie}
              onChange={(e) => setNovaEspecie(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && adicionarEspecie()}
              placeholder="e.g. Rex"
            />
            <div className="modal-actions">
              <button className="btn-secundario" onClick={() => setModalEspecie(false)}>
                Cancel
              </button>
              <button className="btn-principal" onClick={adicionarEspecie}>
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="statusmix-card transferencia-card">
        <div className="section-title-row">
          <div>
            <h2>Import / Export</h2>
            <p>Copy your collection as JSON or restore previously copied data.</p>
          </div>
          <div className="save-info">
            <div className="save-info-item">
              <span>Loaded save</span>
              <strong>{formatarData(dataSaveCarregado)}</strong>
            </div>
            <div className="save-info-item">
              <span>Last change</span>
              <strong>{formatarData(dataUltimaAlteracao)}</strong>
            </div>
            <div className="save-info-item">
              <span>Version</span>
              <strong>v{versaoSave}</strong>
            </div>
          </div>

          <div className="clipboard-actions">
            <button
              type="button"
              className="btn-secundario"
              onClick={exportarJsonClipboard}
              title="Copy JSON to clipboard"
            >
              📋 Copy JSON
            </button>
            <button
              type="button"
              className="btn-secundario"
              onClick={importarJsonClipboard}
              title="Import JSON from clipboard"
            >
              📥 Paste JSON
            </button>
            
            
          </div>
        </div>
      </section>
    </div>
  );
}
