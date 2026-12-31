package main

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
)

// Recheck staged files after the user finishes editing, before moving any
// installed files. The expected hashes came from the verified release.
func (p *updatePlan) verify(root *os.Root, stage string) error {
	for _, name := range packageFiles {
		path := filepath.Join(stage, "next", name)
		info, err := root.Lstat(path)
		if err != nil || !info.Mode().IsRegular() {
			return errors.New("missing staged file")
		}
		f, err := root.Open(path)
		if err != nil {
			return err
		}
		h := sha256.New()
		_, err = io.Copy(h, f)
		f.Close()
		if err != nil || hex.EncodeToString(h.Sum(nil)) != p.Hashes[name] {
			return errors.New("staged file changed")
		}
	}
	return nil
}

var rollbackFailed = errors.New("could not restore one or more files")

// All moves stay on the same volume. Keep backups until every move and
// (if requested) starting the replacement have succeeded.
func (p *updatePlan) install(base, stage string, launch func() error) (failure error) {
	root, err := os.OpenRoot(base)
	if err != nil {
		return err
	}
	defer root.Close()
	if err = p.verify(root, stage); err != nil {
		return err
	}
	type move struct{ from, to string }
	var moved []move
	rename := func(from, to string) error {
		if err := root.Rename(from, to); err != nil {
			return err
		}
		moved = append(moved, move{from, to})
		return nil
	}
	defer func() {
		if failure == nil {
			return
		}
		for i := len(moved) - 1; i >= 0; i-- {
			m := moved[i]
			if err := root.Rename(m.to, m.from); err != nil {
				failure = errors.Join(failure, rollbackFailed, err)
			}
		}
	}()
	if err = root.Mkdir(filepath.Join(stage, "backup"), 0700); err != nil {
		return err
	}
	for _, name := range packageFiles {
		dest := filepath.FromSlash(name)
		backup := filepath.Join(stage, "backup", dest)
		if err = root.MkdirAll(filepath.Dir(backup), 0700); err != nil {
			return err
		}
		if err = root.MkdirAll(filepath.Dir(dest), 0700); err != nil {
			return err
		}
		if info, e := root.Lstat(dest); e == nil {
			if !info.Mode().IsRegular() {
				return errors.New("invalid install target")
			}
			if err = rename(dest, backup); err != nil {
				return err
			}
		} else if !os.IsNotExist(e) || name == appFile {
			return errors.New("invalid installation")
		}
		if err = rename(filepath.Join(stage, "next", dest), dest); err != nil {
			return err
		}
	}
	if p.Restart {
		return launch()
	}
	return nil
}
