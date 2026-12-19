package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type roundTrip func(*http.Request) (*http.Response, error)

func (fn roundTrip) RoundTrip(req *http.Request) (*http.Response, error) { return fn(req) }

func mockServer(fn roundTrip) http.Handler {
	client := externalClient()
	client.Transport = fn
	return handler(client)
}

func localPost(path string) *http.Request {
	req := httptest.NewRequest("POST", origin+path, nil)
	req.Header.Set("Origin", origin)
	req.Header.Set("X-ClashHub", "1")
	return req
}

func invoke(h http.Handler, r *http.Request) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestWebApp(t *testing.T) {
	h := handler(externalClient())
	w := invoke(h, httptest.NewRequest("GET", origin+"/", nil))
	if w.Code != 200 || !strings.Contains(w.Body.String(), "<title>ClashHub") || strings.Contains(w.Body.String(), "registerSW") {
		t.Fatal("missing local app or unexpected service worker")
	}
	for _, p := range []string{"/assets/", "/gamedata/", "/main.go"} {
		if invoke(h, httptest.NewRequest("GET", origin+p, nil)).Code != 404 {
			t.Fatal(p)
		}
	}
}

func TestOnlyLocalAppCanCallAPI(t *testing.T) {
	h := mockServer(func(*http.Request) (*http.Response, error) { t.Fatal("unexpected outbound request"); return nil, nil })
	for _, change := range []func(*http.Request){
		func(r *http.Request) { r.Header.Del("Origin") },
		func(r *http.Request) { r.Header.Set("Origin", "https://shaagmann.github.io") },
		func(r *http.Request) { r.Header.Set("Origin", "null") },
		func(r *http.Request) { r.Host = "example.org" },
		func(r *http.Request) { r.Method = "GET" },
		func(r *http.Request) { r.Method = "OPTIONS" },
		func(r *http.Request) { r.Header.Del("X-ClashHub") },
		func(r *http.Request) { r.Header.Del("Authorization") },
		func(r *http.Request) { r.Header.Add("Authorization", "Bearer second") },
		func(r *http.Request) { r.URL.RawQuery = "next=test" },
		func(r *http.Request) { r.URL.Path = "/local/players/123" },
		func(r *http.Request) { r.URL.Path = "/local/players/2PP/other" },
		func(r *http.Request) { r.URL.Path = "/local/other" },
	} {
		r := localPost("/local/players/2PP")
		r.Header.Set("Authorization", "Bearer test.value.only")
		change(r)
		w := invoke(h, r)
		if w.Code < 400 || w.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Fatal("expected rejection", w.Code)
		}
	}
}

func TestRoutesAndNoSecretsInIPAddressRequests(t *testing.T) {
	for _, tc := range []struct{ local, remote, auth string }{
		{"/local/players/2PP", api + "players/%232PP", "Bearer test.value.one"},
		{"/local/players/8GG", api + "players/%238GG", "Bearer test.value.two"},
		{"/local/locations", api + "locations?limit=1", "Bearer test.value.one"},
		{"/local/ip", ipURL, ""},
	} {
		t.Run(tc.local, func(t *testing.T) {
			h := mockServer(func(r *http.Request) (*http.Response, error) {
				if r.Method != "GET" || r.URL.String() != tc.remote || r.Header.Get("Authorization") != tc.auth ||
					r.Header.Get("Cookie") != "" || r.Header.Get("Origin") != "" || r.Header.Get("X-ClashHub") != "" {
					t.Fatal("incorrect request or copied headers")
				}
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"test":true}`))}, nil
			})
			r := localPost(tc.local)
			r.Header.Set("Authorization", "Bearer test.value.one")
			if tc.auth != "" {
				r.Header.Set("Authorization", tc.auth)
			}
			r.Header.Set("Cookie", "test=1")
			w := invoke(h, r)
			if w.Code != 200 || w.Body.String() != `{"test":true}` || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal(w.Code)
			}
		})
	}
}

func TestErrorDetailsAndRedirects(t *testing.T) {
	for _, tc := range []struct {
		status, expected int
		body, reason     string
	}{
		{403, 403, `{"reason":"accessDenied.invalidIp","message":"private 203.0.113.1"}`, "accessDenied.invalidIp"},
		{403, 403, `{"message":"Invalid authorization"}`, "invalidAuthorization"},
		{429, 429, "private", "upstream"}, {302, 502, "private", "upstream"},
		{200, 502, "private", "invalidResponse"},
	} {
		calls := 0
		h := mockServer(func(*http.Request) (*http.Response, error) {
			calls++
			return &http.Response{StatusCode: tc.status, Header: http.Header{"Location": {"https://example.com/"}}, Body: io.NopCloser(strings.NewReader(tc.body))}, nil
		})
		r := localPost("/local/players/2PP")
		r.Header.Set("Authorization", "Bearer test.value.only")
		w := invoke(h, r)
		if calls != 1 || w.Code != tc.expected || !strings.Contains(w.Body.String(), tc.reason) || strings.Contains(w.Body.String(), "private") || w.Header().Get("Location") != "" {
			t.Fatal(tc.status)
		}
	}
}
