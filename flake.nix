{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs?ref=nixos-26.11";
    nixpkgs-unstable.url = "github:nixos/nixpkgs?ref=nixos-unstable";
    nixpkgs2111.url = "github:NixOS/nixpkgs/nixos-21.11";
    playwright = {
      url = "github:pietdevries94/playwright-web-flake/1.66.1";
      # Build the browsers against this repo's nixpkgs (26.11) so their
      # interpreter/glibc matches the rest of the shell. Without this the
      # pinned flake's older unstable glibc mismatches newer system libs.
      inputs.nixpkgs.follows = "nixpkgs";
    };
    mk.url = "github:x0k/mk";
  };
  outputs =
    {
      self,
      nixpkgs,
      nixpkgs-unstable,
      nixpkgs2111,
      mk,
      playwright,
    }:
    let
      system = "x86_64-linux";
      playwrightBrowsers = playwright.packages.${system}.playwright-driver.browsers;
      pkgs = import nixpkgs {
        inherit system;
        config = {
          permittedInsecurePackages = [ "python-2.7.18.8" ];
        };
      };
      pkgs-unstable = import nixpkgs-unstable {
        inherit system;
      };
      pkgs2111 = import nixpkgs2111 {
        inherit system;
        config = {
          permittedInsecurePackages = [ "nodejs-12.22.12" ];
        };
      };

    in
    {
      packages.${system} = {
        go-compiler = import ./packages/go-runtime/go/go-compiler.nix {
          inherit pkgs;
        };
        gleam-compiler = import ./packages/gleam-runtime/gleam-compiler.nix {
          inherit pkgs;
          # Keep in sync with pkgs-unstable.gleam used to build the stdlib.
          version = "1.19.2";
        };
        gleam-stdlib = import ./packages/gleam-runtime/gleamstd/gleam-stdlib.nix {
          inherit pkgs pkgs-unstable;
        };
        dotnet-compiler = import ./packages/dotnet-runtime/compiler/dotnet-compiler.nix {
          inherit pkgs;
        };
        zig-compiler = import ./packages/zig-runtime/compiler/zig-compiler.nix {
          inherit pkgs-unstable;
        };
        java-doppio = import ./packages/java-runtime/java-doppio.nix {
          inherit pkgs pkgs2111;
        };
      };

      checks.${system} = builtins.mapAttrs (_name: pkg: pkg) self.packages.${system};

      devShells.${system} = {
        default = pkgs.mkShell {
          # NOTE: this is required for NixOS (configuration.nix)
          # programs.nix-ld.enable = true;
          # programs.nix-ld.libraries = with pkgs; [
          #   libcxx      # Provides libc++.so.1
          #   zlib
          #   openssl
          #   glibc
          # ];
          nativeBuildInputs = [
            playwrightBrowsers
          ];
          buildInputs = [
            mk.packages.${system}.default
            pkgs.zip
            pkgs.curl
            pkgs.nodejs_24
            pkgs.bun
            pkgs.pnpm
            pkgs.go
            pkgs-unstable.gleam
            pkgs.python315
            pkgs.dotnet-sdk_11
            pkgs-unstable.binaryen
            pkgs-unstable.zig
          ];
          shellHook = ''
            export PLAYWRIGHT_BROWSERS_PATH=${playwrightBrowsers}
            # Playwright browsers are fully patchelfed against this shell's
            # closures; an inherited LD_LIBRARY_PATH (e.g. from the desktop
            # session or stdenv) would shadow their libraries with
            # incompatible ones and break chromium launches.
            unset LD_LIBRARY_PATH
            source <(COMPLETE=bash mk)
          '';
        };
        java = pkgs.mkShell {
          buildInputs = [
            pkgs2111.nodejs-12_x
            pkgs.jdk8
          ];
          shellHook = ''
            export NPM_CONFIG_PREFIX=~/.npm-global
            export PATH=$NPM_CONFIG_PREFIX/bin:$PATH
          '';
        };
      };
    };
}
