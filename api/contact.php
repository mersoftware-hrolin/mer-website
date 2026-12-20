<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$host = $_SERVER['HTTP_HOST'] ?? '';
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$sameOrigin = $host !== '' ? $scheme . '://' . $host : '';

$allowedOrigins = array_filter(array_map('trim', explode(',', getenv('CONTACT_ALLOWED_ORIGINS') ?: '')));
if ($sameOrigin !== '') {
    $allowedOrigins[] = $sameOrigin;
}

if ($method === 'POST' || $method === 'GET') {
    if ($origin !== '' && !in_array(rtrim($origin, '/'), array_map(static fn($value) => rtrim($value, '/'), $allowedOrigins), true)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'origin']);
        exit;
    }
}

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $scheme === 'https',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

if ($method === 'GET' && (($_GET['action'] ?? '') === 'csrf')) {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    echo json_encode(['ok' => true, 'csrfToken' => $_SESSION['csrf_token']]);
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['ok' => false, 'error' => 'method']);
    exit;
}

$csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if ($origin === '' || !isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $csrfHeader)) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'csrf']);
    exit;
}

$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
$payload = [];
if (str_contains($contentType, 'application/json')) {
    $payload = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($payload)) {
        $payload = [];
    }
} else {
    $payload = $_POST;
}

if (!empty($payload['companyWebsite'])) {
    echo json_encode(['ok' => true, 'test' => 'honeypot']);
    exit;
}

if (!hash_equals($_SESSION['csrf_token'], (string) ($payload['csrfToken'] ?? ''))) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'csrf']);
    exit;
}

$name = trim((string) ($payload['name'] ?? ''));
$company = trim((string) ($payload['company'] ?? ''));
$email = trim((string) ($payload['email'] ?? ''));
$message = trim((string) ($payload['message'] ?? ''));
$lang = ($payload['lang'] ?? 'en') === 'tr' ? 'tr' : 'en';

$errors = [];
if ($name === '' || mb_strlen($name) > 120) $errors['name'] = true;
if (mb_strlen($company) > 160) $errors['company'] = true;
if ($email === '' || mb_strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) $errors['email'] = true;
if ($message === '' || mb_strlen($message) > 5000) $errors['message'] = true;

if ($errors) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'validation', 'fields' => array_keys($errors)]);
    exit;
}

$tenantId = trim((string) getenv('GRAPH_TENANT_ID'));
$clientId = trim((string) getenv('GRAPH_CLIENT_ID'));
$clientSecret = (string) getenv('GRAPH_CLIENT_SECRET');
$sender = trim((string) (getenv('GRAPH_SENDER') ?: 'info@mersoftware.com.tr'));
$recipient = 'info@mersoftware.com.tr';

if ($tenantId === '' || $clientId === '' || $clientSecret === '' || $sender === '') {
    http_response_code(503);
    echo json_encode(['ok' => false, 'error' => 'configuration']);
    exit;
}

$curl = curl_init('https://login.microsoftonline.com/' . rawurlencode($tenantId) . '/oauth2/v2.0/token');
curl_setopt_array($curl, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => http_build_query([
        'client_id' => $clientId,
        'client_secret' => $clientSecret,
        'scope' => 'https://graph.microsoft.com/.default',
        'grant_type' => 'client_credentials',
    ]),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
]);
$tokenResponse = curl_exec($curl);
$tokenStatus = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
$tokenCurlError = curl_errno($curl);
curl_close($curl);

if ($tokenCurlError !== 0 || $tokenStatus < 200 || $tokenStatus >= 300) {
    http_response_code(502);
    echo json_encode(['ok' => false, 'error' => 'graph']);
    exit;
}

$tokenData = json_decode((string) $tokenResponse, true);
$accessToken = is_array($tokenData) ? ($tokenData['access_token'] ?? '') : '';
if (!is_string($accessToken) || $accessToken === '') {
    http_response_code(502);
    echo json_encode(['ok' => false, 'error' => 'graph']);
    exit;
}

$subjectPrefix = $lang === 'tr' ? 'Web sitesi iletişim talebi' : 'Website contact inquiry';
$subject = $subjectPrefix . ' — ' . $name;
$textLines = [
    'Name: ' . $name,
    'Company: ' . ($company !== '' ? $company : '-'),
    'Email: ' . $email,
    'Language: ' . strtoupper($lang),
    '',
    $message,
];

$mailPayload = [
    'message' => [
        'subject' => mb_substr($subject, 0, 255),
        'body' => [
            'contentType' => 'Text',
            'content' => implode("\n", $textLines),
        ],
        'toRecipients' => [
            ['emailAddress' => ['address' => $recipient]],
        ],
        'replyTo' => [
            ['emailAddress' => ['address' => $email, 'name' => $name]],
        ],
    ],
    'saveToSentItems' => true,
];

$curl = curl_init('https://graph.microsoft.com/v1.0/users/' . rawurlencode($sender) . '/sendMail');
curl_setopt_array($curl, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode($mailPayload, JSON_UNESCAPED_UNICODE),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . $accessToken,
        'Content-Type: application/json',
    ],
]);
$sendResponse = curl_exec($curl);
$sendStatus = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
$sendCurlError = curl_errno($curl);
curl_close($curl);

if ($sendCurlError !== 0 || $sendStatus < 200 || $sendStatus >= 300) {
    http_response_code(502);
    echo json_encode(['ok' => false, 'error' => 'graph']);
    exit;
}

unset($_SESSION['csrf_token']);
echo json_encode(['ok' => true]);
