<?php
/**
 * DG-Dev – Réception des formulaires de rétractation (retractation.html).
 * À placer à la racine du site, à côté de devis.php, sur l'hébergement OVH.
 */

// ===================== RÉGLAGES =====================
const DESTINATAIRE   = 'contact@dg-dev.pro';   // où tu reçois les rétractations
const EXPEDITEUR     = 'contact@dg-dev.pro';   // doit être une adresse du domaine dg-dev.pro (exigence OVH)
const NOM_EXPEDITEUR = 'DG-Dev';
// ====================================================

date_default_timezone_set('Europe/Paris');

$veutJson = isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false;

function repondre(bool $ok, string $erreur = ''): void
{
    global $veutJson;
    if ($veutJson) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $erreur]);
    } else {
        // JavaScript désactivé : simple page de confirmation
        header('Content-Type: text/html; charset=utf-8');
        $texte = $ok ? 'Votre rétractation est bien envoyée. Un accusé de réception vous a été adressé par email.' : $erreur;
        echo '<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>Formulaire de rétractation</title><p>'
            . htmlspecialchars($texte) . '</p><p><a href="retractation.html">Retour au formulaire</a></p></html>';
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    repondre(false, 'Méthode non autorisée.');
}

// Piège anti-robots : un humain ne voit pas ce champ, il doit donc rester vide.
if (!empty($_POST['site_web'])) {
    repondre(true);
}

function brut(string $nom): string
{
    $v = $_POST[$nom] ?? '';
    return is_string($v) ? trim($v) : '';
}

// Texte brut sur une ligne (évite l'injection d'en-têtes)
function champ(string $nom, int $max = 150): string
{
    return mb_substr(str_replace(["\r", "\n"], ' ', brut($nom)), 0, $max);
}

// Date AAAA-MM-JJ valide, rendue en JJ/MM/AAAA ; '' sinon
function dateFr(string $nom): string
{
    $d = DateTime::createFromFormat('!Y-m-d', brut($nom));
    return $d && $d->format('Y-m-d') === brut($nom) ? $d->format('d/m/Y') : '';
}

$prestation    = champ('prestation', 150);
$numeroDevis   = champ('numero_devis', 40);
$dateSignature = dateFr('date_signature');
$nom           = champ('nom', 150);
$adresse       = mb_substr(brut('adresse'), 0, 400);
$email         = champ('email', 150);
$date          = dateFr('date');
$declaration   = brut('declaration') === 'oui';
$consent       = brut('consentement') === 'oui';

if ($prestation === '' || $numeroDevis === '' || $nom === '' || $adresse === '') {
    repondre(false, 'Merci de remplir tous les champs obligatoires.');
}
if ($dateSignature === '' || $date === '') {
    repondre(false, 'Merci d\'indiquer des dates valides.');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    repondre(false, "L'adresse email semble incorrecte.");
}
if (!$declaration) {
    repondre(false, 'Merci de cocher la déclaration de rétractation.');
}
if (!$consent) {
    repondre(false, "Merci d'accepter l'utilisation de vos informations pour traiter votre rétractation.");
}

// ---------- Mail pour toi ----------
$recu  = date('d/m/Y à H:i');
$sujet = 'Rétractation – devis n° ' . $numeroDevis . ' – ' . $nom;
$corps = "Formulaire de rétractation reçu depuis dg-dev.pro\n"
       . "------------------------------------------\n"
       . "Je / nous vous notifie / notifions par la présente ma / notre rétractation\n"
       . "du contrat portant sur la prestation de services ci-dessous :\n\n"
       . "Prestation          : $prestation\n"
       . "N° du devis         : $numeroDevis\n"
       . "Devis signé le      : $dateSignature\n"
       . "Nom du consommateur : $nom\n"
       . "Adresse             :\n$adresse\n\n"
       . "Email               : $email\n"
       . "Date                : $date\n"
       . "------------------------------------------\n"
       . "Reçu le $recu\n"
       . "Rappel : rembourser les paiements reçus au plus tard 14 jours après cette date.\n";

function entetes(string $repondreA): string
{
    $from = '=?UTF-8?B?' . base64_encode(NOM_EXPEDITEUR) . '?= <' . EXPEDITEUR . '>';
    return "From: $from\r\n"
         . "Reply-To: $repondreA\r\n"
         . "MIME-Version: 1.0\r\n"
         . "Content-Type: text/plain; charset=UTF-8\r\n"
         . "Content-Transfer-Encoding: base64\r\n";
}

function corpsEncode(string $s): string
{
    return chunk_split(base64_encode($s));
}

function sujetUtf8(string $s): string
{
    return '=?UTF-8?B?' . base64_encode($s) . '?=';
}

$envoye = mail(DESTINATAIRE, sujetUtf8($sujet), corpsEncode($corps), entetes($email), '-f' . EXPEDITEUR);

if (!$envoye) {
    repondre(false, "L'envoi a échoué. Écrivez-moi directement à " . DESTINATAIRE . '.');
}

// ---------- Accusé de réception pour le client (support durable, art. L221-21 du Code de la consommation) ----------
// Ne reprend aucun texte saisi : sinon un robot pourrait s'en servir pour envoyer
// du spam à n'importe qui depuis l'adresse dg-dev.pro.
$corpsClient = "Bonjour,\n\n"
    . "Nous accusons réception de votre formulaire de rétractation, reçu le $recu.\n"
    . "Si vous avez effectué des paiements, ils vous seront remboursés au plus tard 14 jours après cette date,\n"
    . "par le même moyen de paiement que celui utilisé, sauf accord contraire.\n\n"
    . "Si vous n'êtes pas à l'origine de cette demande, répondez simplement à ce message.\n\n"
    . "Cordialement,\n"
    . "Dimitri Garrigues – DG-Dev\n"
    . "305 avenue Général Henri José Gouraud, 83200 Toulon\n"
    . "https://dg-dev.pro\n";
mail($email, sujetUtf8('Accusé de réception de votre rétractation – DG-Dev'), corpsEncode($corpsClient), entetes(DESTINATAIRE), '-f' . EXPEDITEUR);

repondre(true);
