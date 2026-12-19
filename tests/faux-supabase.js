/* Fixture navigateur. Aucun appel à Supabase. */
(function () {
  const cfg = window.fixture;
  let session = !cfg.signedOut;
  let authChange;
  const id = "test-001";
  const today = new Date().toISOString();
  const patient = { id, numero: 1, prenom: "Camille", nom: "Exemple <test>", date_naissance: "2000-01-01", telephone: "00 00 00 00", cree_le: today };
  const profil = { id, nom: "Personnel fictif", email: "test@example.invalid", role: cfg.role, actif: !cfg.disabled };
  const lignes = [{ medicament: "Produit fictif", posologie: "Texte de démonstration" }];
  const data = {
    patients: [patient],
    constantes: [],
    consultations: [],
    examens_imagerie: [
      { id: "radio-1", patient_id: id, patients: patient, type_examen: "radiographie", libelle: "Radiographie fictive", statut: "demande" },
      { id: "echo-1", patient_id: id, patients: patient, type_examen: "echographie", libelle: "Échographie fictive", statut: "demande" }
    ],
    profils: [profil],
    patients_medical: [{ allergies: "Alerte fictive" }],
    rendez_vous: [{ id, nom: "Camille Exemple", telephone: "00 00 00 00", date_souhaitee: today.slice(0, 10), moment: "Matin", statut: "en_attente" }],
    articles: [{ id, nom: "Article fictif", categorie: "Consommable", unite: "pièce", quantite: 2, seuil: 4 }],
    ordonnances: [{ id, numero: 1, date: today, lignes }],
    paiements: [{ id, patient_id: id, numero: 1, date: today, patient_nom: "Camille Exemple", mode: "especes", total: 2500, lignes: [{ libelle: "Acte fictif", prix: 2500, quantite: 1 }] }],
    journal: [{ date: today, action: "Essai fictif" }]
  };
  if (cfg.stockLong) {
    data.articles = Array.from({ length: 12 }, (_, index) => ({
      ...data.articles[0],
      id: "article-" + index,
      nom: "Article fictif " + String(index + 1).padStart(2, "0")
    }));
  }
  if (cfg.imagerieLongue) {
    data.examens_imagerie = Array.from({ length: 8 }, (_, index) => ({
      ...data.examens_imagerie[0],
      id: "examen-" + index,
      libelle: "Examen fictif " + (index + 1)
    }));
  }
  window.fixtureLongue = () => {
    lignes.push(...Array.from({ length: 30 }, (_, i) => ({ medicament: "Élément fictif " + (i + 1), posologie: "Description fictive ".repeat(5) })));
  };
  window.supabase = { createClient: () => ({
    auth: {
      onAuthStateChange: callback => { authChange = callback; },
      getSession: async () => ({ data: { session: session ? { user: { id } } : null } }),
      signInWithPassword: async ({ password }) => {
        if (cfg.offline) throw Error("Failed to fetch");
        if (password !== "exemple-fictif") return { error: { message: "Invalid login" } };
        session = true;
        return { data: { user: { id } } };
      },
      signOut: async () => { session = false; authChange("SIGNED_OUT"); return {}; }
    },
    from(table) {
      window.fixtureTables.push(table);
      let single = false;
      let write;
      const filtres = {};
      let affichageVide = false;
      let plage;
      const query = {
        then(resolve) {
          const rows = affichageVide ? [] : data[table] || [];
          if (table === "examens_imagerie") {
            if (write && cfg.erreurImagerie) return resolve({ error: { message: "Failed to fetch" } });
            const correspond = row => Object.entries(filtres).every(([key, value]) => row[key] === value);
            if (write?.method === "insert") rows.unshift({ id: "examen-" + rows.length, patients: patient, ...write.values });
            if (write?.method === "update") rows.filter(correspond).forEach(row => Object.assign(row, write.values));
            const resultats = rows.filter(correspond);
            return resolve({ data: single ? resultats[0] : plage ? resultats.slice(plage[0], plage[1] + 1) : resultats });
          }
          if (table === "constantes" || table === "consultations") {
            if (write?.method === "insert") {
              const row = { id: table + "-" + rows.length, pris_le: today, date: today, ...write.values };
              rows.push(row);
              return resolve({ data: row });
            }
            return resolve({ data: rows.filter(row => row.patient_id === filtres.patient_id) });
          }
          if (table === "patients") {
            if (write?.method === "insert") {
              const numero = rows.length + 1;
              const dossier = { ...write.values, id: "patient-" + numero, numero, cree_le: today };
              rows.push(dossier);
              return resolve({ data: dossier });
            }
            if (filtres.id) {
              const index = rows.findIndex(dossier => dossier.id === filtres.id);
              if (write?.method === "delete") {
                if (cfg.role !== "admin" || cfg.refusSuppression || index < 0) return resolve({ data: null });
                return resolve({ data: rows.splice(index, 1)[0] });
              }
              if (write?.method === "update" && index >= 0) Object.assign(rows[index], write.values);
              return resolve({ data: rows[index] });
            }
          }
          if (table === "paiements" && filtres.patient_id) {
            return resolve({ data: rows.filter(paiement => paiement.patient_id === filtres.patient_id) });
          }
          if (write) return resolve({ error: { message: "Failed to fetch" } });
          resolve({ data: single ? rows[0] || null : rows, count: rows.length });
        }
      };
      for (const method of ["select", "neq", "lte", "gte", "lt", "gt", "in", "order", "limit"]) {
        query[method] = () => query;
      }
      query.range = (debut, fin) => { plage = [debut, fin]; return query; };
      query.eq = (clé, valeur) => { filtres[clé] = valeur; return query; };
      query.or = filtre => { affichageVide = filtre.includes("introuvable"); return query; };
      for (const method of ["single", "maybeSingle"]) {
        query[method] = () => { single = true; return query; };
      }
      for (const method of ["insert", "update", "delete"]) {
        query[method] = values => { write = { method, values }; return query; };
      }
      return query;
    }
  }) };
  window.fixtureExpire = () => authChange("SIGNED_OUT");
})();
