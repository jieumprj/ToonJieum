//go:build !windows

package main

import (
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"time"
)

func prepareLaunch() bool       { return true }
func showError(message string)  { log.Fatal(message) }
func hideConsole(cmd *exec.Cmd) {}

func runDesktop(a *app) error {
	if os.Getenv("TOONJIEUM_HEADLESS") != "1" {
		return fmt.Errorf("Windows용 앱입니다.")
	}
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer l.Close()
	h := headless{app: a, token: id(), host: l.Addr().String()}
	fmt.Println("http://" + h.host + "/#" + h.token)
	server := &http.Server{Handler: h.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	return server.Serve(l)
}
