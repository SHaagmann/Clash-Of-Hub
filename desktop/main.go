// ClashHub for Windows serves its embedded web app on IPv4 loopback.
// Player data and API keys are held only for the lifetime of each request.
package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"regexp"
	"runtime"
	"strings"
	"time"
)

//go:embed all:web
var assets embed.FS

const (
	address = "127.0.0.1:38765"
	origin  = "http://" + address
	api     = "https://api.clashofclans.com/v1/"
	ipURL   = "https://api.ipify.org?format=json"
)

var playerPath = regexp.MustCompile(`^/local/players/([0289PYLQGRJCUV]{3,15})$`)
var authHeader = regexp.MustCompile(`^Bearer [a-zA-Z0-9._~+/-]+=*$`)

func externalClient() *http.Client {
	return &http.Client{
		Timeout:       12 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
}

// Never echo upstream messages: they may contain an IP or other personal data.
func sendError(w http.ResponseWriter, status int, reason string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"reason": reason})
}

func upstreamError(w http.ResponseWriter, status int, body []byte) {
	var detail struct{ Reason, Message string }
	_ = json.Unmarshal(body, &detail)
	reason := "upstream"
	if status == http.StatusForbidden {
		switch {
		case detail.Reason == "accessDenied.invalidIp" || strings.Contains(strings.ToLower(detail.Message), "does not allow access from ip"):
			reason = "accessDenied.invalidIp"
		case strings.EqualFold(detail.Message, "Invalid authorization"):
			reason = "invalidAuthorization"
		}
	}
	if status < 400 || status > 599 {
		status = http.StatusBadGateway
	}
	sendError(w, status, reason)
}

func serveAPI(w http.ResponseWriter, r *http.Request, client *http.Client) {
	// The local UI uses POST so the browser includes the exact Origin. No CORS
	// support, arbitrary destinations, redirects, cookies or incoming bodies.
	if r.Method != "POST" || r.Header.Get("Origin") != origin || r.Header.Get("X-ClashHub") != "1" ||
		r.URL.RawQuery != "" || r.URL.RawPath != "" || r.ContentLength != 0 {
		sendError(w, 403, "localRequestDenied")
		return
	}
	var target string
	switch r.URL.Path {
	case "/local/locations":
		target = api + "locations?limit=1"
	case "/local/ip":
		target = ipURL
	default:
		match := playerPath.FindStringSubmatch(r.URL.Path)
		if match == nil {
			sendError(w, 404, "unknownEndpoint")
			return
		}
		target = api + "players/%23" + match[1]
	}
	req, err := http.NewRequestWithContext(r.Context(), "GET", target, nil)
	if err != nil {
		sendError(w, 500, "localRequestError")
		return
	}
	if target != ipURL {
		auth := r.Header.Get("Authorization")
		if len(auth) > 8199 || len(r.Header.Values("Authorization")) != 1 || !authHeader.MatchString(auth) {
			sendError(w, 401, "invalidAuthorization")
			return
		}
		req.Header.Set("Authorization", auth)
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "ClashHub/1.0")
	response, err := client.Do(req)
	if err != nil {
		if timeout, ok := err.(net.Error); ok && timeout.Timeout() {
			sendError(w, 504, "timeout")
			return
		}
		sendError(w, 502, "unreachable")
		return
	}
	defer response.Body.Close()
	const limit = 2 << 20
	body, err := io.ReadAll(io.LimitReader(response.Body, limit+1))
	if err != nil || len(body) > limit {
		sendError(w, 502, "invalidResponse")
		return
	}
	if response.StatusCode != 200 {
		upstreamError(w, response.StatusCode, body)
		return
	}
	if !json.Valid(body) {
		sendError(w, 502, "invalidResponse")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(body)
}

func handler(client *http.Client) http.Handler {
	dir, err := fs.Sub(assets, "web")
	if err != nil {
		panic("Web-App fehlt")
	}
	files := http.FileServerFS(dir)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "frame-ancestors 'none'; connect-src 'self'; base-uri 'none'; object-src 'none'")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		w.Header().Set("Referrer-Policy", "same-origin")
		if r.Host != address || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != origin) {
			sendError(w, 403, "localRequestDenied")
			return
		}
		if strings.HasPrefix(r.URL.Path, "/local/") {
			serveAPI(w, r, client)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			http.NotFound(w, r)
			return
		}
		if r.URL.Path != "/" {
			file, err := fs.Stat(dir, strings.TrimPrefix(r.URL.Path, "/"))
			if err != nil || file.IsDir() {
				http.NotFound(w, r)
				return
			}
		}
		// Windows MIME mappings for .js and .css can vary with installed tools.
		switch {
		case strings.HasSuffix(r.URL.Path, ".js"):
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		case strings.HasSuffix(r.URL.Path, ".css"):
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
		case strings.HasSuffix(r.URL.Path, ".webp"):
			w.Header().Set("Content-Type", "image/webp")
		}
		files.ServeHTTP(w, r)
	})
}

func main() {
	ln, err := net.Listen("tcp4", address)
	if err != nil {
		fmt.Println("ClashHub konnte nicht starten. Port 38765 ist belegt. Ist ClashHub bereits geöffnet?")
		fmt.Println("Zum Beenden die Eingabetaste drücken.")
		fmt.Scanln()
		os.Exit(1)
	}
	server := &http.Server{Handler: handler(externalClient()), ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 10 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: 60 * time.Second,
		MaxHeaderBytes: 32768, ErrorLog: log.New(io.Discard, "", 0)}
	fmt.Println("ClashHub für Windows")
	fmt.Println("Im Browser öffnen:", origin+"/#accounts")
	fmt.Println("Für die Synchronisierung dieses Fenster und die App geöffnet lassen.")
	fmt.Println("Mit Strg+C oder durch Schließen dieses Fensters beenden.")
	if runtime.GOOS == "windows" && len(os.Args) == 1 {
		_ = exec.Command("explorer.exe", origin+"/#accounts").Start()
	}
	if err := server.Serve(ln); err != nil {
		fmt.Println("ClashHub wurde beendet.")
	}
}
