// Paramètres du cabinet — modifiez ici sans toucher au reste du code.
window.CABINET = {
  nom: "Cabinet Médical Amidou Dounake",

  // En-tête des ordonnances et des reçus
  adresse: "Banconi Zekenekorobougou, face à la pharmacie Djiguiya au Razel — Bamako, Mali",
  telephones: "66 88 60 33 / 76 44 40 52",
  // Ordonnance (reprend le carnet papier du cabinet)
  adresseOrdonnance: "Banconi Zèkènèkorobougou Face à la Pharmacie Djiguiya au Razel",
  voeuxOrdonnance: "Avec nos Vœux de Meilleure Santé",
  fondOrdonnance: "#f5cde0",   // couleur du papier (rose du carnet) ; "#ffffff" pour économiser l'encre

  // Numéro WhatsApp qui reçoit les demandes de rendez-vous (format international, sans + ni espaces)
  whatsapp: "22366886033",

  horaires: "Ouvert 24 h/24, 7 j/7",

  // Base de données Supabase — Supabase → Project Settings → API
  // La clé "anon / publishable" est faite pour être publique : la sécurité vient des règles RLS (supabase/schema.sql).
  // Ne mettez JAMAIS la clé "service_role" / "secret" ici.
  supabaseUrl: "https://svycrgezemtkxbgueqte.supabase.co",
  supabaseAnonKey: "sb_publishable_tbZppLuX3BaEie4i-CaZ0g_mL0-nJaj"
};
