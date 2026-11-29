<?php
require_once 'config/database.php';

class Database {
    private $baseUrl;
    private $apiKey;
    private $lastError = null;

    public function __construct() {
        if (!function_exists('curl_init')) {
            die("Ekstensi PHP cURL belum aktif. Aktifkan extension=curl di php.ini.");
        }
        $this->baseUrl = rtrim(SUPABASE_URL, '/');
        $this->apiKey = SUPABASE_KEY;
    }

    public function getLastError() {
        return $this->lastError;
    }

    private function request($method, $path, $body = null, $extraHeaders = [], $isBinary = false) {
        $this->lastError = null;
        $url = $this->baseUrl . $path;

        $ch = curl_init($url);
        $headers = array_merge([
            'apikey: ' . $this->apiKey,
            'Authorization: Bearer ' . $this->apiKey,
        ], $extraHeaders);

        if (!$isBinary) {
            $headers[] = 'Content-Type: application/json';
            $headers[] = 'Accept: application/json';
        }

        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => strtoupper($method),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_TIMEOUT => 20,
        ]);

        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $isBinary ? $body : json_encode($body));
        }

        $responseBody = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($responseBody === false) {
            $this->lastError = 'Koneksi ke Supabase gagal: ' . $curlError;
            return null;
        }

        $decoded = json_decode($responseBody, true);

        if ($httpCode >= 400) {
            if (is_array($decoded) && isset($decoded['message'])) {
                $this->lastError = $decoded['message'];
            } elseif (is_array($decoded) && isset($decoded['error'])) {
                $this->lastError = is_string($decoded['error']) ? $decoded['error'] : json_encode($decoded['error']);
            } else {
                $this->lastError = "Supabase error (HTTP $httpCode)";
            }
            return null;
        }

        if ($responseBody === '' || $responseBody === null) {
            return [];
        }

        return is_array($decoded) ? $decoded : [];
    }

    public function select($table, $queryParams = []) {
        $query = http_build_query($queryParams);
        $path = '/rest/v1/' . rawurlencode($table) . ($query !== '' ? '?' . $query : '');
        $result = $this->request('GET', $path);
        return is_array($result) ? $result : [];
    }

    public function insert($table, $data) {
        $path = '/rest/v1/' . rawurlencode($table);
        $result = $this->request('POST', $path, $data, [
            'Prefer: return=representation',
        ]);
        return $result !== null;
    }

    public function update($table, $matchParams, $data) {
        $query = http_build_query($matchParams);
        $path = '/rest/v1/' . rawurlencode($table) . '?' . $query;
        $result = $this->request('PATCH', $path, $data, [
            'Prefer: return=representation',
        ]);
        return $result !== null;
    }

    public function delete($table, $matchParams) {
        $query = http_build_query($matchParams);
        $path = '/rest/v1/' . rawurlencode($table) . '?' . $query;
        $result = $this->request('DELETE', $path, null, [
            'Prefer: return=minimal',
        ]);
        return $result !== null;
    }

    public function rpc($functionName, $params = []) {
        $path = '/rest/v1/rpc/' . rawurlencode($functionName);
        return $this->request('POST', $path, $params);
    }

    public function uploadFile($bucket, $objectPath, $tmpFilePath, $mimeType) {
        $binary = @file_get_contents($tmpFilePath);
        if ($binary === false) {
            $this->lastError = 'Gagal membaca file gambar.';
            return null;
        }

        $path = '/storage/v1/object/' . rawurlencode($bucket) . '/' . rawurlencode($objectPath);
        $result = $this->request('POST', $path, $binary, [
            'Content-Type: ' . $mimeType,
            'x-upsert: true',
        ], true);

        if ($result === null) {
            return null;
        }

        return $this->baseUrl . '/storage/v1/object/public/' . rawurlencode($bucket) . '/' . rawurlencode($objectPath);
    }

    public function deleteFile($bucket, $objectPath) {
        $path = '/storage/v1/object/' . rawurlencode($bucket) . '/' . rawurlencode($objectPath);
        $result = $this->request('DELETE', $path);
        return $result !== null;
    }
}
?>
