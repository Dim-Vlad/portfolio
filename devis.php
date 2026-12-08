<?php
/**
 * DG-Dev – Réception des demandes de devis du portfolio.
 * À placer à la racine du site, à côté de index.html, sur l'hébergement OVH.
 *
 * Avant la mise en ligne :
 *  - créer l'adresse contact@dg-dev.pro dans l'espace client OVH (rubrique E-mails) ;
 *  - vérifier les deux adresses ci-dessous.
 */

// ===================== RÉGLAGES =====================
const DESTINATAIRE   = 'contact@dg-dev.pro';   // où tu reçois les demandes
const EXPEDITEUR     = 'contact@dg-dev.pro';   // doit être une adresse du domaine dg-dev.pro (exigence OVH)
const NOM_EXPEDITEUR = 'DG-Dev';
const ACCUSE_RECEPTION = true;                 // envoyer un mail de confirmation au client

// Valeurs acceptées : à garder identiques à la liste « Vous êtes » du formulaire dans index.html
const STRUCTURES = ['Association ou club', 'Commerçant ou artisan', 'Indépendant ou profession libérale', 'Entreprise', 'Particulier'];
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
        $texte = $ok ? 'Merci ! Votre demande est bien envoyée, je vous réponds sous 24 h.' : $erreur;
        echo '<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>Demande de devis</title><p>'
            . htmlspecialchars($texte) . '</p><p><a href="index.html#devis">Retour au site</a></p></html>';
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    repondre(false, 'Méthode non autorisée.');
}

// Piège anti-robots : un humain ne voit pas ce champ, il doit donc rester vide.
if (!empty($_POST['site_web'])) {
    repondre(true); // on fait semblant que tout va bien, sans rien envoyer
}

function brut(string $nom): string
{
    $v = $_POST[$nom] ?? '';
    return is_string($v) ? trim($v) : '';
}

// Nettoyage : texte brut, sans retours à la ligne pour les champs courts (évite l'injection d'en-têtes).
function champ(string $nom, int $max = 150): string
{
    return mb_substr(str_replace(["\r", "\n"], ' ', brut($nom)), 0, $max);
}

$nom        = champ('nom', 100);
$email      = champ('email', 150);
$telephone  = champ('telephone', 30);
$structure  = champ('structure', 60);
$projet     = champ('projet', 60);
$budget     = champ('budget', 40);
$delai      = champ('delai', 40);
$message    = mb_substr(brut('message'), 0, 3000);
$consent    = brut('consentement') === 'oui';

if ($nom === '' || $message === '' || !in_array($structure, STRUCTURES, true) || $projet === '') {
    repondre(false, 'Merci de remplir tous les champs obligatoires.');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    repondre(false, "L'adresse email semble incorrecte.");
}
if (!$consent) {
    repondre(false, "Merci d'accepter l'utilisation de vos informations pour traiter votre demande.");
}

// ---------- Mail pour toi ----------
$sujet = 'Demande de devis – ' . $projet . ' – ' . $nom;
$corps = "Nouvelle demande de devis depuis dg-dev.pro\n"
       . "------------------------------------------\n"
       . "Nom        : $nom\n"
       . "Email      : $email\n"
       . "Téléphone  : " . ($telephone ?: '—') . "\n"
       . "Structure  : $structure\n"
       . "Projet     : $projet\n"
       . "Budget     : " . ($budget ?: 'Non précisé') . "\n"
       . "Délai      : " . ($delai ?: 'Non précisé') . "\n"
       . "------------------------------------------\n"
       . "Message :\n$message\n\n"
       . "Reçu le " . date('d/m/Y à H:i') . "\n";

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

// ---------- Accusé de réception pour le client ----------
// Ne reprend aucun texte saisi (nom, projet, message) : sinon un robot pourrait s'en servir
// pour envoyer du spam à n'importe qui depuis l'adresse dg-dev.pro.
if (ACCUSE_RECEPTION) {
    $corpsClient = "Bonjour,\n\n"
        . "Merci pour votre demande de devis.\n"
        . "Je l'ai bien reçue et je reviens vers vous sous 24 h pour en discuter.\n\n"
        . "À très vite,\n"
        . "Dimitri Garrigues – DG-Dev\n"
        . "Développeur web · Toulon\n"
        . "https://dg-dev.pro\n";
    mail($email, sujetUtf8('Votre demande de devis a bien été reçue – DG-Dev'), corpsEncode($corpsClient), entetes(DESTINATAIRE), '-f' . EXPEDITEUR);
}

repondre(true);
