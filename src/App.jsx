import { useEffect, useRef, useState } from "react";
import html2pdf from "html2pdf.js";
import { supabase } from "./supabaseClient";

const STORAGE_KEY = "mmprev_catalogo_v1";

const CATALOGO_INIZIALE = [
  {
    id: "cat-1",
    titolo: "1. Servizi DJ Set & Console",
    voci: [
      {
        id: "dj-4h",
        nome: "DJ Set Party & Ricevimento (fino a 4 ore)",
        descrizione: "Console DJ professionale, selezione musicale su misura e impianto audio fino a 100 persone.",
        prezzo: 500,
      },
      {
        id: "dj-full",
        nome: "DJ Set Giornata Intera (Matrimonio Completo)",
        descrizione: "Copertura musicale continua dall'aperitivo fino al dopocena (fino a 8 ore).",
        prezzo: 850,
      },
      {
        id: "ora-extra",
        nome: "Ora Extra DJ Set",
        descrizione: "Prolungamento orario oltre il pacchetto concordato.",
        prezzo: 80,
      },
      {
        id: "vocalist",
        nome: "Animazione & Vocalist",
        descrizione: "Intrattenimento vocale, presentazione momenti chiave e coinvolgimento ospiti.",
        prezzo: 200,
      },
    ],
  },
  {
    id: "cat-2",
    titolo: "2. Postazioni Aggiuntive Matrimoni",
    voci: [
      {
        id: "cerimonia",
        nome: "Impianto Audio Cerimonia in Location",
        descrizione: "Diffusione sonora dedicata per rito civile/simbolico con 2 radiomicrofoni.",
        prezzo: 150,
      },
      {
        id: "aperitivo",
        nome: "Postazione Aperitivo di Benvenuto",
        descrizione: "Secondo impianto indipendente in giardino, terrazza o bordo piscina.",
        prezzo: 120,
      },
      {
        id: "torta",
        nome: "Postazione Taglio Torta Esterno",
        descrizione: "Impianto audio dedicato per il momento del taglio torta all'aperto.",
        prezzo: 100,
      },
      {
        id: "live-ospite",
        nome: "Musicista Live Ospite (Sassofonista / Violinista)",
        descrizione: "Accompagnamento strumentale dal vivo su base DJ durante aperitivo o party.",
        prezzo: 350,
      },
    ],
  },
  {
    id: "cat-3",
    titolo: "3. Eventi Aziendali, Meeting & Gala",
    voci: [
      {
        id: "speech",
        nome: "Service Audio Speech & Conferenze",
        descrizione: "Mixer digitale, 2 radiomicrofoni professionali e diffusione per relatori/premiazioni.",
        prezzo: 250,
      },
      {
        id: "potenziamento",
        nome: "Potenziamento Impianto Audio (oltre 150 ospiti)",
        descrizione: "Coppia di subwoofer ad alta potenza e satelliti per grandi sale o spazi aperti.",
        prezzo: 200,
      },
      {
        id: "video",
        nome: "Noleggio Videoproiettore & Telo / Schermo TV",
        descrizione: "Supporto video per proiezione presentazioni aziendali, loghi o video commemorativi.",
        prezzo: 180,
      },
    ],
  },
  {
    id: "cat-4",
    titolo: "4. Luci, Effetti Scenografici & Logistica",
    voci: [
      {
        id: "luci-pista",
        nome: "Luci Pista da Ballo (Piantana LED & Teste Mobili)",
        descrizione: "Illuminazione dinamica sincronizzata a tempo di musica per il party serale.",
        prezzo: 150,
      },
      {
        id: "luci-arch",
        nome: "Illuminazione Architetturale (Set 6 Fari LED Wireless)",
        descrizione: "Fari a batteria per colorare pareti, colonne o alberi della location.",
        prezzo: 150,
      },
      {
        id: "sparkular",
        nome: "Coppia Fontane Luminose Fredde (Sparkular)",
        descrizione: "Effetto scenografico sicuro indoor/outdoor per ingresso sposi, taglio torta o premiazioni.",
        prezzo: 180,
      },
      {
        id: "trasferta",
        nome: "Trasferta Fuori Provincia",
        descrizione: "Rimborso chilometrico e logistica oltre 50 km dalla sede.",
        prezzo: 70,
      },
    ],
  },
];

function euro(num) {
  return `${Number(num || 0).toFixed(2).replace(".", ",")} €`;
}

function creaId(prefisso = "id") {
  return `${prefisso}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const foglioRef = useRef(null);

  // --- STATO AUTENTICAZIONE SUPABASE ---
  const [session, setSession] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // --- STATO PREVENTIVO ---
  const [cliente, setCliente] = useState("");
  const [tipoEvento, setTipoEvento] = useState("Matrimonio");
  const [dataEvento, setDataEvento] = useState("");
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [usaIva, setUsaIva] = useState(true);
  const [logoErrore, setLogoErrore] = useState(false);
  const [esportando, setEsportando] = useState(false);

  // --- STATO SEZIONI E VOCI ---
  const [sezioni, setSezioni] = useState(() => {
    try {
      const salvato = localStorage.getItem(STORAGE_KEY);
      if (salvato) {
        const parsed = JSON.parse(salvato);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignora errori di storage
    }
    return CATALOGO_INIZIALE;
  });

  const [selezioni, setSelezioni] = useState({});
  const [quantitaMap, setQuantitaMap] = useState({});

  const [nuovaSezioneTitolo, setNuovaSezioneTitolo] = useState("");
  const [sezioneInModifica, setSezioneInModifica] = useState(null);
  const [titoloSezioneTemp, setTitoloSezioneTemp] = useState("");
  const [formNuovaVoce, setFormNuovaVoce] = useState({});
  const [voceInModifica, setVoceInModifica] = useState(null);
  const [voceTemp, setVoceTemp] = useState({ nome: "", descrizione: "", prezzo: "" });

  // Controlla sessione attiva e ascolta login/logout
  useEffect(() => {
    if (!supabase) {
      setAuthError("Configura VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nel file .env.");
      setLoadingAuth(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Salva in localStorage ad ogni modifica
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sezioni));
    } catch {
      // ignora errori di storage
    }
  }, [sezioni]);

  // Carica servizi da Supabase solo quando l'utente è autenticato
  useEffect(() => {
    if (!session?.user || !supabase) return;

    async function caricaDaSupabase() {
      const { data, error } = await supabase
        .from("servizi")
        .select("*")
        .order("created_at", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        const mappa = new Map();
        data.forEach((item) => {
          const cat = item.categoria || "1. Servizi DJ Set & Console";
          if (!mappa.has(cat)) {
            mappa.set(cat, { id: creaId("cat"), titolo: cat, voci: [] });
          }
          mappa.get(cat).voci.push({
            id: item.id,
            nome: item.nome,
            descrizione: item.descrizione || "",
            prezzo: Number(item.prezzo_unitario) || 0,
            fromDb: true,
          });
        });
        setSezioni(Array.from(mappa.values()));
      }
    }

    caricaDaSupabase();
  }, [session]);

  async function accedi(e) {
    e.preventDefault();
    if (!supabase) {
      setAuthError("Client Supabase non configurato.");
      return;
    }

    setAuthError("");
    setSubmittingAuth(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setSubmittingAuth(false);
    if (error) {
      setAuthError("Credenziali non valide o utente non abilitato su Supabase.");
    }
  }

  async function esci() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setPassword("");
  }

  // --- GESTIONE SEZIONI ---
  function aggiungiSezione(e) {
    e.preventDefault();
    const titolo = nuovaSezioneTitolo.trim();
    if (!titolo) return;

    setSezioni((prev) => [...prev, { id: creaId("cat"), titolo, voci: [] }]);
    setNuovaSezioneTitolo("");
  }

  function avviaModificaSezione(sezione) {
    setSezioneInModifica(sezione.id);
    setTitoloSezioneTemp(sezione.titolo);
  }

  function salvaModificaSezione(sezioneId) {
    const nuovoTitolo = titoloSezioneTemp.trim();
    if (!nuovoTitolo) return;

    setSezioni((prev) =>
      prev.map((s) => (s.id === sezioneId ? { ...s, titolo: nuovoTitolo } : s))
    );
    setSezioneInModifica(null);
  }

  async function eliminaSezione(sezione) {
    if (!window.confirm(`Vuoi eliminare l'intera sezione "${sezione.titolo}" e tutte le sue voci?`)) {
      return;
    }

    const idsVoci = sezione.voci.map((v) => v.id);
    setSezioni((prev) => prev.filter((s) => s.id !== sezione.id));
    setSelezioni((prev) => {
      const copia = { ...prev };
      idsVoci.forEach((id) => delete copia[id]);
      return copia;
    });

    if (supabase && session?.user) {
      for (const voce of sezione.voci) {
        if (voce.fromDb) {
          await supabase.from("servizi").delete().eq("id", voce.id);
        }
      }
    }
  }

  // --- GESTIONE VOCI ---
  function aggiornaFormNuovaVoce(sezioneId, campo, valore) {
    setFormNuovaVoce((prev) => ({
      ...prev,
      [sezioneId]: {
        aperta: true,
        nome: "",
        descrizione: "",
        prezzo: "",
        ...(prev[sezioneId] || {}),
        [campo]: valore,
      },
    }));
  }

  async function aggiungiVoce(e, sezione) {
    e.preventDefault();
    const dati = formNuovaVoce[sezione.id] || {};
    const nome = (dati.nome || "").trim();
    const descrizione = (dati.descrizione || "").trim();
    const prezzo = parseFloat(String(dati.prezzo || "0").replace(",", ".")) || 0;

    if (!nome) return;

    let nuovaVoce = {
      id: creaId("voce"),
      nome,
      descrizione,
      prezzo,
    };

    if (supabase && session?.user) {
      const { data, error } = await supabase
        .from("servizi")
        .insert({
          user_id: session.user.id,
          categoria: sezione.titolo,
          nome,
          descrizione,
          prezzo_unitario: prezzo,
        })
        .select()
        .single();

      if (!error && data) {
        nuovaVoce = {
          id: data.id,
          nome: data.nome,
          descrizione: data.descrizione || "",
          prezzo: Number(data.prezzo_unitario) || 0,
          fromDb: true,
        };
      }
    }

    setSezioni((prev) =>
      prev.map((s) =>
        s.id === sezione.id ? { ...s, voci: [...s.voci, nuovaVoce] } : s
      )
    );

    setFormNuovaVoce((prev) => ({
      ...prev,
      [sezione.id]: { aperta: false, nome: "", descrizione: "", prezzo: "" },
    }));
  }

  function avviaModificaVoce(voce) {
    setVoceInModifica(voce.id);
    setVoceTemp({
      nome: voce.nome,
      descrizione: voce.descrizione || "",
      prezzo: String(voce.prezzo),
    });
  }

  async function salvaModificaVoce(sezioneId, voce) {
    const nome = voceTemp.nome.trim();
    const descrizione = voceTemp.descrizione.trim();
    const prezzo = parseFloat(String(voceTemp.prezzo).replace(",", ".")) || 0;
    if (!nome) return;

    setSezioni((prev) =>
      prev.map((s) =>
        s.id === sezioneId
          ? {
              ...s,
              voci: s.voci.map((v) =>
                v.id === voce.id ? { ...v, nome, descrizione, prezzo } : v
              ),
            }
          : s
      )
    );
    setVoceInModifica(null);

    if (supabase && session?.user && voce.fromDb) {
      await supabase
        .from("servizi")
        .update({ nome, descrizione, prezzo_unitario: prezzo })
        .eq("id", voce.id);
    }
  }

  async function eliminaVoce(sezioneId, voce) {
    if (!window.confirm(`Eliminare la voce "${voce.nome}"?`)) return;

    setSezioni((prev) =>
      prev.map((s) =>
        s.id === sezioneId
          ? { ...s, voci: s.voci.filter((v) => v.id !== voce.id) }
          : s
      )
    );
    setSelezioni((prev) => {
      const copia = { ...prev };
      delete copia[voce.id];
      return copia;
    });

    if (supabase && session?.user && voce.fromDb) {
      await supabase.from("servizi").delete().eq("id", voce.id);
    }
  }

  function ripristinaPredefiniti() {
    if (!window.confirm("Vuoi ripristinare tutte le sezioni e voci originali?")) return;
    localStorage.removeItem(STORAGE_KEY);
    setSezioni(CATALOGO_INIZIALE);
    setSelezioni({});
    setQuantitaMap({});
  }

  // --- CALCOLI PREVENTIVO ---
  function toggleServizio(id) {
    setSelezioni((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function cambiaQuantita(id, valore) {
    const num = parseInt(valore, 10);
    setQuantitaMap((prev) => ({
      ...prev,
      [id]: Number.isNaN(num) || num < 1 ? 1 : num,
    }));
  }

  const tutteLeVoci = sezioni.flatMap((s) => s.voci);

  const imponibile = tutteLeVoci.reduce((acc, v) => {
    if (!selezioni[v.id]) return acc;
    const qta = quantitaMap[v.id] || 1;
    return acc + v.prezzo * qta;
  }, 0);

  const iva = usaIva ? imponibile * 0.22 : 0;
  const totale = imponibile + iva;
  const numeroSelezionati = Object.values(selezioni).filter(Boolean).length;

  async function scaricaPDF() {
    if (numeroSelezionati === 0) {
      alert("Seleziona almeno un servizio prima di scaricare il PDF.");
      return;
    }

    const elemento = foglioRef.current;
    if (!elemento) return;

    const nomePulito = cliente.trim()
      ? `Preventivo_${cliente.trim().replace(/[^a-zA-Z0-9]/g, "_")}.pdf`
      : "Preventivo_DJ.pdf";

    setEsportando(true);
    await new Promise((r) => setTimeout(r, 50));

    const opzioni = {
      margin: 10,
      filename: nomePulito,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    };

    try {
      await html2pdf().set(opzioni).from(elemento).save();
    } catch {
      window.print();
    } finally {
      setEsportando(false);
    }
  }

  function stampaPagina() {
    if (numeroSelezionati === 0) {
      alert("Seleziona almeno un servizio prima di stampare.");
      return;
    }
    window.print();
  }

  if (loadingAuth) {
    return (
      <div className="foglio" style={{ textAlign: "center", padding: 40 }}>
        Verifica accesso in corso...
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="foglio" style={{ maxWidth: 420, marginTop: 40 }}>
        <h1 style={{ fontSize: 20, marginTop: 0 }}>Accesso Riservato</h1>
        <p style={{ fontSize: 14, color: "#475569", marginTop: 0 }}>
          Inserisci email e password del tuo account Supabase per accedere al preventivo.
        </p>

        <form onSubmit={accedi} style={{ display: "grid", gap: 12 }}>
          <div>
            <label
              htmlFor="login-email"
              style={{ display: "block", fontSize: 13, fontWeight: "bold", marginBottom: 4 }}
            >
              Email (utente Supabase)
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="nome@dominio.it"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{
                width: "100%",
                padding: 9,
                border: "1px solid #94a3b8",
                borderRadius: 4,
                fontSize: 14,
              }}
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              style={{ display: "block", fontSize: 13, fontWeight: "bold", marginBottom: 4 }}
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: "100%",
                padding: 9,
                border: "1px solid #94a3b8",
                borderRadius: 4,
                fontSize: 14,
              }}
            />
          </div>

          {authError && (
            <div
              style={{
                padding: 10,
                background: "#fee2e2",
                color: "#b91c1c",
                borderRadius: 4,
                fontSize: 13,
              }}
            >
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={submittingAuth}
            style={{
              padding: 12,
              background: "#0f172a",
              color: "#ffffff",
              border: "none",
              borderRadius: 6,
              fontSize: 15,
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            {submittingAuth ? "Accesso in corso..." : "Accedi"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div
      ref={foglioRef}
      className={`foglio ${esportando ? "modalita-esportazione" : ""}`}
      id="area-preventivo"
    >
      {/* BARRA UTENTE AUTENTICATO (nascosta in PDF e stampa) */}
      <div
        className="no-print"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          padding: "8px 12px",
          marginBottom: 16,
          background: "#f8fafc",
          border: "1px solid #cbd5e1",
          borderRadius: 6,
          fontSize: 13,
          flexWrap: "wrap",
        }}
      >
        <span>
          Connesso come: <strong>{session.user.email}</strong>
        </span>
        <button
          type="button"
          onClick={esci}
          style={{
            padding: "5px 10px",
            background: "#e2e8f0",
            color: "#0f172a",
            border: "1px solid #cbd5e1",
            borderRadius: 4,
            cursor: "pointer",
            fontWeight: "bold",
          }}
        >
          Esci
        </button>
      </div>

      <div className="intestazione">
        <div className="logo-area">
          {!logoErrore ? (
            <img
              src="/logo.png"
              alt="Logo Azienda"
              crossOrigin="anonymous"
              onError={() => setLogoErrore(true)}
            />
          ) : (
            <div style={{ fontSize: 20, fontWeight: "bold", color: "#1d4ed8" }}>
              🎧 MARCO MOSERLE
            </div>
          )}
        </div>
        <div className="dati-azienda">
          <h2>MARCO MOSERLE</h2>
          <div>Via Esempio 10 - 36061 Bassano del Grappa (VI)</div>
          <div>Tel: +39 333 0000000 | Email: contatto@tuosito.it</div>
          <div>
            <strong>P.IVA: 00000000000</strong>
          </div>
        </div>
      </div>

      <h1 style={{ fontSize: 21, marginTop: 0 }}>Preventivo DJ Set</h1>

      <div className="griglia-dati">
        <div>
          <label htmlFor="cliente">Cliente / Coppia / Azienda</label>
          <input
            type="text"
            id="cliente"
            placeholder="Es. Luca & Anna / Rossi Srl"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="tipo-evento">Tipo Evento</label>
          <select
            id="tipo-evento"
            value={tipoEvento}
            onChange={(e) => setTipoEvento(e.target.value)}
          >
            <option value="Matrimonio">Matrimonio</option>
            <option value="Evento Aziendale">Evento Aziendale</option>
            <option value="Festa Privata">Festa Privata / Compleanno</option>
          </select>
        </div>
        <div>
          <label htmlFor="data-evento">Data Evento</label>
          <input
            type="date"
            id="data-evento"
            value={dataEvento}
            onChange={(e) => setDataEvento(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="location">Location</label>
          <input
            type="text"
            id="location"
            placeholder="Es. Nome Villa o Hotel"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
      </div>

      {/* BARRA GESTIONE SEZIONI (nascosta in PDF e stampa) */}
      <form
        onSubmit={aggiungiSezione}
        className="no-print"
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 18,
          padding: 10,
          background: "#f1f5f9",
          borderRadius: 6,
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          placeholder="Nuova sezione (es. 5. Pacchetti Extra)"
          value={nuovaSezioneTitolo}
          onChange={(e) => setNuovaSezioneTitolo(e.target.value)}
          style={{
            flex: 1,
            minWidth: 200,
            padding: "8px 10px",
            border: "1px solid #94a3b8",
            borderRadius: 4,
          }}
        />
        <button
          type="submit"
          style={{
            padding: "8px 14px",
            background: "#0f172a",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          + Aggiungi sezione
        </button>
        <button
          type="button"
          onClick={ripristinaPredefiniti}
          style={{
            padding: "8px 12px",
            background: "#e2e8f0",
            color: "#334155",
            border: "1px solid #cbd5e1",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          Ripristina default
        </button>
      </form>

      {/* ELENCO SEZIONI E VOCI */}
      {sezioni.map((sezione) => {
        const haAttivi = sezione.voci.some((v) => Boolean(selezioni[v.id]));
        const formVoce = formNuovaVoce[sezione.id] || {
          aperta: false,
          nome: "",
          descrizione: "",
          prezzo: "",
        };

        return (
          <div
            key={sezione.id}
            className={`sezione ${!haAttivi ? "senza-voci" : ""}`}
            data-sezione
          >
            <div
              className="titolo-sezione"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {sezioneInModifica === sezione.id ? (
                <div style={{ display: "flex", gap: 6, flex: 1 }}>
                  <input
                    type="text"
                    value={titoloSezioneTemp}
                    onChange={(e) => setTitoloSezioneTemp(e.target.value)}
                    style={{
                      flex: 1,
                      padding: "4px 8px",
                      borderRadius: 4,
                      border: "none",
                      fontSize: 14,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => salvaModificaSezione(sezione.id)}
                    style={{
                      padding: "4px 10px",
                      background: "#16a34a",
                      color: "#fff",
                      border: "none",
                      borderRadius: 4,
                      cursor: "pointer",
                    }}
                  >
                    Salva
                  </button>
                  <button
                    type="button"
                    onClick={() => setSezioneInModifica(null)}
                    style={{
                      padding: "4px 8px",
                      background: "#64748b",
                      color: "#fff",
                      border: "none",
                      borderRadius: 4,
                      cursor: "pointer",
                    }}
                  >
                    Annulla
                  </button>
                </div>
              ) : (
                <>
                  <span>{sezione.titolo}</span>
                  <div className="no-print" style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      onClick={() =>
                        aggiornaFormNuovaVoce(
                          sezione.id,
                          "aperta",
                          !formVoce.aperta
                        )
                      }
                      style={{
                        padding: "3px 8px",
                        fontSize: 12,
                        background: "#16a34a",
                        color: "#fff",
                        border: "none",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      + Voce
                    </button>
                    <button
                      type="button"
                      onClick={() => avviaModificaSezione(sezione)}
                      style={{
                        padding: "3px 8px",
                        fontSize: 12,
                        background: "#334155",
                        color: "#fff",
                        border: "none",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      Modifica
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminaSezione(sezione)}
                      style={{
                        padding: "3px 8px",
                        fontSize: 12,
                        background: "#dc2626",
                        color: "#fff",
                        border: "none",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      Elimina
                    </button>
                  </div>
                </>
              )}
            </div>

            {formVoce.aperta && (
              <form
                onSubmit={(e) => aggiungiVoce(e, sezione)}
                className="no-print"
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 3fr 100px auto",
                  gap: 8,
                  padding: 10,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: 4,
                  marginBottom: 8,
                }}
              >
                <input
                  type="text"
                  required
                  placeholder="Nome servizio"
                  value={formVoce.nome}
                  onChange={(e) =>
                    aggiornaFormNuovaVoce(sezione.id, "nome", e.target.value)
                  }
                  style={{ padding: 6, border: "1px solid #94a3b8", borderRadius: 4 }}
                />
                <input
                  type="text"
                  placeholder="Descrizione (opzionale)"
                  value={formVoce.descrizione}
                  onChange={(e) =>
                    aggiornaFormNuovaVoce(
                      sezione.id,
                      "descrizione",
                      e.target.value
                    )
                  }
                  style={{ padding: 6, border: "1px solid #94a3b8", borderRadius: 4 }}
                />
                <input
                  type="text"
                  required
                  placeholder="Prezzo €"
                  value={formVoce.prezzo}
                  onChange={(e) =>
                    aggiornaFormNuovaVoce(sezione.id, "prezzo", e.target.value)
                  }
                  style={{ padding: 6, border: "1px solid #94a3b8", borderRadius: 4 }}
                />
                <button
                  type="submit"
                  style={{
                    padding: "6px 12px",
                    background: "#16a34a",
                    color: "#fff",
                    border: "none",
                    borderRadius: 4,
                    fontWeight: "bold",
                    cursor: "pointer",
                  }}
                >
                  Aggiungi
                </button>
              </form>
            )}

            {sezione.voci.map((v) => {
              const attiva = Boolean(selezioni[v.id]);
              const qta = quantitaMap[v.id] || 1;
              const sub = attiva ? v.prezzo * qta : 0;

              if (voceInModifica === v.id) {
                return (
                  <div
                    key={v.id}
                    className="no-print"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "2fr 3fr 90px auto auto",
                      gap: 8,
                      padding: 10,
                      background: "#fef9c3",
                      borderBottom: "1px solid #e2e8f0",
                      alignItems: "center",
                    }}
                  >
                    <input
                      type="text"
                      value={voceTemp.nome}
                      onChange={(e) =>
                        setVoceTemp((p) => ({ ...p, nome: e.target.value }))
                      }
                      style={{ padding: 6, border: "1px solid #94a3b8", borderRadius: 4 }}
                    />
                    <input
                      type="text"
                      value={voceTemp.descrizione}
                      onChange={(e) =>
                        setVoceTemp((p) => ({
                          ...p,
                          descrizione: e.target.value,
                        }))
                      }
                      style={{ padding: 6, border: "1px solid #94a3b8", borderRadius: 4 }}
                    />
                    <input
                      type="text"
                      value={voceTemp.prezzo}
                      onChange={(e) =>
                        setVoceTemp((p) => ({ ...p, prezzo: e.target.value }))
                      }
                      style={{ padding: 6, border: "1px solid #94a3b8", borderRadius: 4 }}
                    />
                    <button
                      type="button"
                      onClick={() => salvaModificaVoce(sezione.id, v)}
                      style={{
                        padding: "6px 10px",
                        background: "#16a34a",
                        color: "#fff",
                        border: "none",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      Salva
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoceInModifica(null)}
                      style={{
                        padding: "6px 8px",
                        background: "#64748b",
                        color: "#fff",
                        border: "none",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      ✕
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={v.id}
                  className={`riga-servizio ${!attiva ? "non-attivo" : ""}`}
                >
                  <div className="col-sinistra">
                    <input
                      type="checkbox"
                      className="spunta"
                      checked={attiva}
                      onChange={() => toggleServizio(v.id)}
                    />
                    <div>
                      <span className="nome-servizio">{v.nome}</span>
                      {v.descrizione && (
                        <span className="desc-servizio">{v.descrizione}</span>
                      )}
                    </div>
                  </div>
                  <div className="col-destra">
                    <span>{v.prezzo} €</span>
                    <input
                      type="number"
                      className="input-qta"
                      value={qta}
                      min="1"
                      onChange={(e) => cambiaQuantita(v.id, e.target.value)}
                    />
                    <span className="subtotale">{euro(sub)}</span>
                    <button
                      type="button"
                      className="no-print"
                      title="Modifica voce"
                      onClick={() => avviaModificaVoce(v)}
                      style={{
                        padding: "4px 7px",
                        fontSize: 12,
                        background: "#e2e8f0",
                        border: "1px solid #cbd5e1",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className="no-print"
                      title="Elimina voce"
                      onClick={() => eliminaVoce(sezione.id, v)}
                      style={{
                        padding: "4px 7px",
                        fontSize: 12,
                        background: "#fee2e2",
                        color: "#b91c1c",
                        border: "1px solid #fecaca",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}

      <div className={`note-area ${!note.trim() ? "campo-vuoto-stampa" : ""}`}>
        <label
          htmlFor="note"
          style={{
            display: "block",
            fontSize: 13,
            fontWeight: "bold",
            marginBottom: 5,
            color: "#334155",
          }}
        >
          Note aggiuntive e condizioni particolari
        </label>
        <textarea
          id="note"
          rows="3"
          placeholder="Orari indicativi, richieste musicali o accordi specifici..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="totali-box">
        <div className="controllo-iva" style={{ marginBottom: 8 }}>
          <label style={{ fontSize: 14, cursor: "pointer" }}>
            <input
              type="checkbox"
              id="usa-iva"
              checked={usaIva}
              onChange={(e) => setUsaIva(e.target.checked)}
            />{" "}
            Applica IVA 22%
          </label>
        </div>
        <div className="riga-totale">
          <span>Imponibile:</span>
          <span id="imponibile">{euro(imponibile)}</span>
        </div>
        {usaIva && (
          <div className="riga-totale" id="riga-iva">
            <span>IVA (22%):</span>
            <span id="valore-iva">{euro(iva)}</span>
          </div>
        )}
        <div className="riga-totale totale-generale">
          <span>TOTALE:</span>
          <span id="totale">{euro(totale)}</span>
        </div>
      </div>

      <div className="piede">
        Preventivo valido 30 giorni. Eventuali diritti SIAE / SCF restano a carico
        dell&apos;organizzatore dell&apos;evento.
      </div>

      <div className="barra-pulsanti">
        <button type="button" className="btn-pdf" onClick={scaricaPDF}>
          ⬇️ SCARICA FILE PDF
        </button>
        <button type="button" className="btn-print" onClick={stampaPagina}>
          🖨️ STAMPA
        </button>
      </div>
    </div>
  );
}
