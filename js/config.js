/* =========================================================
   CONFIGURATION — à remplir une seule fois
   ---------------------------------------------------------
   Récupérez ces 2 valeurs dans votre projet Supabase :
   Project Settings → API → "Project URL" et "anon public" key.
   Tant que ces champs restent vides, le portfolio fonctionne
   en mode démo avec la liste de projets ci-dessous (js/data.js),
   mais la connexion et l'ajout en ligne sont désactivés.
   ========================================================= */
window.PORTFOLIO_CONFIG = {
  SUPABASE_URL: "https://zadosrxichgfhelyrxdf.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_7BQg1sqY_V_FZpkpCHHM9Q_vibH0Z3I",

  // Infos affichées dans le hero (modifiables librement)
  OWNER_NAME: "Dimitri Garrigues",
  OWNER_BRAND: "DG-Dev",
  OWNER_ROLE: "Développeur web · Toulon",
  OWNER_TAGLINE:
    "Je conçois des applications et des sites sur mesure — du jeu navigateur à l'outil métier, en passant par les sites de clubs et les apps de gestion.",
  OWNER_LOCATION: "Toulon (83)",

  // Section « À propos » : chaque chaîne est un paragraphe
  OWNER_ABOUT: [
    "Développeur web autodidacte, je transforme des besoins concrets en applications et sites sur mesure. Du jeu dans le navigateur à l'outil métier, en passant par les sites de clubs sportifs et les applications de gestion, j'aime concevoir des solutions simples, utiles et soignées.",
    "Je consolide cette pratique par une formation diplômante Graduate Développeur Flutter chez STUDI (2023–2029), pour aller plus loin — notamment vers le développement d'applications mobiles.",
  ],

  // Texte de la carte « Parcours », tant qu'il n'a pas été modifié dans l'espace privé
  // (une ligne vide sépare deux paragraphes)
  OWNER_PARCOURS:
    "Je m'appelle Dimitri, j'habite à Toulon et je suis développeur web.\n\n" +
    "Pendant plus de 13 ans, j'ai travaillé au service du public, au contact quotidien des particuliers, des commerçants et des professionnels de la région. J'y ai appris l'essentiel : écouter, être fiable, et tenir mes engagements.\n\n" +
    "Passionné d'informatique depuis toujours, j'ai fait de cette passion mon métier en me formant au développement web. Je crée aujourd'hui des sites et des outils sur mesure, et je dépanne aussi les ordinateurs de ceux qui en ont besoin.\n\n" +
    "Je suis également président d'un club de volley-ball de la région. Je connais donc de l'intérieur la réalité d'une association : des bénévoles qui manquent de temps, des inscriptions à gérer, des partenaires à valoriser, et un site qui doit pouvoir se mettre à jour sans être informaticien.",

  // Parcours (affiché dans la carte « À propos »)
  OWNER_FACTS: [
    { icon: "🎓", label: "STUDI — Graduate Développeur Flutter", value: "2023 – 2029" },
    { icon: "🚀", label: "Parcours", value: "Autodidacte" },
    { icon: "📍", label: "Localisation", value: "Toulon (83)" },
  ],

  // Coordonnées & réseaux (repris de votre carte de visite)
  OWNER_EMAIL: "contact@dg-dev.pro",
  OWNER_PHONE: "+33603891971",
  OWNER_PHONE_DISPLAY: "06 03 89 19 71",
  OWNER_LINKEDIN: "https://www.linkedin.com/in/dimitri-garrigues-4b76a317b/",
  OWNER_GITHUB: "https://github.com/Dim-Vlad",
  OWNER_REDDIT: "https://www.reddit.com/user/AsleepAd420/",
  OWNER_VCARD: "https://www.volleyballollioulais.fr/vCard/DG-Dev.vcf",
};
