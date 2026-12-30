// Generated from tokens.json and theme.template.ts. Run: python3 generate.py
export type Mode = "light" | "dark";
export type ThemeName = Mode | "owner";
export type Hex = string;

export interface ShadowToken {
  color: Hex;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  opacity: number;
  elevation: number;
}
export interface TypeToken {
  family: "display" | "ui" | "mono";
  web: { size: number; lineHeight: number };
  mobile: { size: number; lineHeight: number };
  weight: number;
  letterSpacingEm: number;
  uppercase: boolean;
  nativeFont: string;
}
export interface GridToken {
  columns: number;
  gutter: number;
  margin: number;
  maxWidth: number;
}

const raw = {
  "logos": {
    "pathBase": "Package root; paths are relative to the directory containing tokens.json.",
    "alt": "Sideline360",
    "minimumSizes": {
      "lockup": {
        "width": 120,
        "unit": "px/pt",
        "printWidthMm": 32
      },
      "mark": {
        "width": 24,
        "unit": "px/pt"
      },
      "wordmark": {
        "width": 100,
        "unit": "px/pt"
      }
    },
    "minimumSizeAppliesTo": "Visible artwork, excluding transparent or solid padding. Use each asset minFileWidth when sizing the complete image.",
    "clearSpace": {
      "basis": "Height of the 360 lettering, on all four sides of the visible artwork.",
      "ratioOfArtworkHeight": 0.2881,
      "ratioOfFileHeight": 0.1565,
      "guideApproximation": 0.25,
      "includedInFiles": true
    },
    "approvedBackgrounds": [
      "#FFFFFF",
      "#F4F6F9",
      "#081426",
      "#000000"
    ],
    "themes": {
      "light": {
        "lockup": "lockup-on-light",
        "mark": "mark-on-light",
        "wordmark": "wordmark-on-light"
      },
      "dark": {
        "lockup": "lockup-on-dark",
        "mark": "mark-on-dark",
        "wordmark": "wordmark-on-dark"
      },
      "owner": {
        "lockup": "lockup-on-dark",
        "mark": "mark-on-dark",
        "wordmark": "wordmark-on-dark"
      }
    },
    "canonicalFormat": "SVG",
    "vector": {
      "lockup-on-light": "logos/sideline360-lockup-on-light.svg",
      "lockup-on-dark": "logos/sideline360-lockup-on-dark.svg",
      "mark-on-light": "logos/sideline360-mark-on-light.svg",
      "mark-on-dark": "logos/sideline360-mark-on-dark.svg",
      "wordmark-on-light": "logos/sideline360-wordmark-on-light.svg",
      "wordmark-on-dark": "logos/sideline360-wordmark-on-dark.svg"
    },
    "vectorNote": "SVG is the canonical logo source. All PNG logo files are exports generated from the SVGs.",
    "approval": {
      "approvedBy": "Approved by the product owner",
      "date": "2026-12-28",
      "record": "logos/approval-record-2026-12-28/"
    },
    "aspectRatioBasis": "SVG viewBox. Light-background lockup and wordmark PNG exports retain their previous canvas sizes, which differ only in padding.",
    "assets": {
      "lockup-on-light": {
        "kind": "lockup",
        "transparent": true,
        "backgrounds": [
          "#FFFFFF",
          "#F4F6F9"
        ],
        "source": "logos/sideline360-lockup-on-light.svg",
        "svg": "logos/sideline360-lockup-on-light.svg",
        "viewBox": [
          0,
          0,
          4000,
          1648
        ],
        "path": "logos/sideline360-lockup-on-light.png",
        "pathFormat": "PNG export",
        "width": 4000,
        "height": 1655,
        "aspectRatio": 2.4272,
        "artworkBounds": {
          "x": 399,
          "y": 380,
          "width": 3196,
          "height": 895
        },
        "artworkAspectRatio": 3.5709,
        "minWidth": 120,
        "minFileWidth": 151,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-lockup-on-light.png",
            "width": 4000,
            "height": 1655
          },
          "1x": {
            "path": "logos/sideline360-lockup-on-light@1x.png",
            "width": 400,
            "height": 166
          },
          "2x": {
            "path": "logos/sideline360-lockup-on-light@2x.png",
            "width": 800,
            "height": 331
          },
          "3x": {
            "path": "logos/sideline360-lockup-on-light@3x.png",
            "width": 1200,
            "height": 496
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-lockup-on-light.png",
            "width": 4000,
            "height": 1655
          },
          "1x": {
            "path": "logos/sideline360-lockup-on-light@1x.png",
            "width": 400,
            "height": 166
          },
          "2x": {
            "path": "logos/sideline360-lockup-on-light@2x.png",
            "width": 800,
            "height": 331
          },
          "3x": {
            "path": "logos/sideline360-lockup-on-light@3x.png",
            "width": 1200,
            "height": 496
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.2881,
          "ratioOfFileHeight": 0.1565,
          "includedPadding": {
            "left": 399,
            "top": 380,
            "right": 405,
            "bottom": 380
          }
        }
      },
      "lockup-on-dark": {
        "kind": "lockup",
        "transparent": true,
        "backgrounds": [
          "#000000",
          "#081426"
        ],
        "source": "logos/sideline360-lockup-on-dark.svg",
        "svg": "logos/sideline360-lockup-on-dark.svg",
        "viewBox": [
          0,
          0,
          4000,
          1648
        ],
        "path": "logos/sideline360-lockup-on-dark.png",
        "pathFormat": "PNG export",
        "width": 4000,
        "height": 1648,
        "aspectRatio": 2.4272,
        "artworkBounds": {
          "x": 399,
          "y": 377,
          "width": 3196,
          "height": 894
        },
        "artworkAspectRatio": 3.5749,
        "minWidth": 120,
        "minFileWidth": 151,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-lockup-on-dark.png",
            "width": 4000,
            "height": 1648
          },
          "1x": {
            "path": "logos/sideline360-lockup-on-dark@1x.png",
            "width": 400,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-lockup-on-dark@2x.png",
            "width": 800,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-lockup-on-dark@3x.png",
            "width": 1200,
            "height": 494
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-lockup-on-dark.png",
            "width": 4000,
            "height": 1648
          },
          "1x": {
            "path": "logos/sideline360-lockup-on-dark@1x.png",
            "width": 400,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-lockup-on-dark@2x.png",
            "width": 800,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-lockup-on-dark@3x.png",
            "width": 1200,
            "height": 494
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.2857,
          "ratioOfFileHeight": 0.1553,
          "includedPadding": {
            "left": 399,
            "top": 377,
            "right": 405,
            "bottom": 377
          }
        }
      },
      "lockup-navy": {
        "kind": "lockup",
        "transparent": false,
        "backgrounds": [
          "#081426"
        ],
        "source": "logos/sideline360-lockup-on-dark.svg",
        "svg": "logos/sideline360-lockup-on-dark.svg",
        "viewBox": [
          0,
          0,
          4000,
          1648
        ],
        "path": "logos/sideline360-lockup-navy.png",
        "pathFormat": "PNG export",
        "width": 4000,
        "height": 1648,
        "aspectRatio": 2.4272,
        "artworkBounds": {
          "x": 399,
          "y": 377,
          "width": 3196,
          "height": 894
        },
        "artworkAspectRatio": 3.5749,
        "minWidth": 120,
        "minFileWidth": 151,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-lockup-navy.png",
            "width": 4000,
            "height": 1648
          },
          "1x": {
            "path": "logos/sideline360-lockup-navy@1x.png",
            "width": 400,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-lockup-navy@2x.png",
            "width": 800,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-lockup-navy@3x.png",
            "width": 1200,
            "height": 494
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-lockup-navy.png",
            "width": 4000,
            "height": 1648
          },
          "1x": {
            "path": "logos/sideline360-lockup-navy@1x.png",
            "width": 400,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-lockup-navy@2x.png",
            "width": 800,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-lockup-navy@3x.png",
            "width": 1200,
            "height": 494
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.2857,
          "ratioOfFileHeight": 0.1553,
          "includedPadding": {
            "left": 399,
            "top": 377,
            "right": 405,
            "bottom": 377
          }
        },
        "exportBackground": "#081426"
      },
      "lockup-black": {
        "kind": "lockup",
        "transparent": false,
        "backgrounds": [
          "#000000"
        ],
        "source": "logos/sideline360-lockup-on-dark.svg",
        "svg": "logos/sideline360-lockup-on-dark.svg",
        "viewBox": [
          0,
          0,
          4000,
          1648
        ],
        "path": "logos/sideline360-lockup-black.png",
        "pathFormat": "PNG export",
        "width": 4000,
        "height": 1648,
        "aspectRatio": 2.4272,
        "artworkBounds": {
          "x": 399,
          "y": 377,
          "width": 3196,
          "height": 894
        },
        "artworkAspectRatio": 3.5749,
        "minWidth": 120,
        "minFileWidth": 151,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-lockup-black.png",
            "width": 4000,
            "height": 1648
          },
          "1x": {
            "path": "logos/sideline360-lockup-black@1x.png",
            "width": 400,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-lockup-black@2x.png",
            "width": 800,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-lockup-black@3x.png",
            "width": 1200,
            "height": 494
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-lockup-black.png",
            "width": 4000,
            "height": 1648
          },
          "1x": {
            "path": "logos/sideline360-lockup-black@1x.png",
            "width": 400,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-lockup-black@2x.png",
            "width": 800,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-lockup-black@3x.png",
            "width": 1200,
            "height": 494
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.2857,
          "ratioOfFileHeight": 0.1553,
          "includedPadding": {
            "left": 399,
            "top": 377,
            "right": 405,
            "bottom": 377
          }
        },
        "exportBackground": "#000000"
      },
      "mark-on-light": {
        "kind": "mark",
        "transparent": true,
        "backgrounds": [
          "#FFFFFF",
          "#F4F6F9"
        ],
        "source": "logos/sideline360-mark-on-light.svg",
        "svg": "logos/sideline360-mark-on-light.svg",
        "viewBox": [
          0,
          0,
          2048,
          2048
        ],
        "path": "logos/sideline360-mark-on-light.png",
        "pathFormat": "PNG export",
        "width": 2048,
        "height": 2048,
        "aspectRatio": 1.0,
        "artworkBounds": {
          "x": 246,
          "y": 247,
          "width": 1554,
          "height": 1553
        },
        "artworkAspectRatio": 1.0006,
        "minWidth": 24,
        "minFileWidth": 32,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-mark-on-light.png",
            "width": 2048,
            "height": 2048
          },
          "24": {
            "path": "logos/sideline360-mark-on-light-24.png",
            "width": 24,
            "height": 24
          },
          "48": {
            "path": "logos/sideline360-mark-on-light-48.png",
            "width": 48,
            "height": 48
          },
          "96": {
            "path": "logos/sideline360-mark-on-light-96.png",
            "width": 96,
            "height": 96
          },
          "192": {
            "path": "logos/sideline360-mark-on-light-192.png",
            "width": 192,
            "height": 192
          },
          "512": {
            "path": "logos/sideline360-mark-on-light-512.png",
            "width": 512,
            "height": 512
          },
          "1024": {
            "path": "logos/sideline360-mark-on-light-1024.png",
            "width": 1024,
            "height": 1024
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-mark-on-light.png",
            "width": 2048,
            "height": 2048
          },
          "24": {
            "path": "logos/sideline360-mark-on-light-24.png",
            "width": 24,
            "height": 24
          },
          "48": {
            "path": "logos/sideline360-mark-on-light-48.png",
            "width": 48,
            "height": 48
          },
          "96": {
            "path": "logos/sideline360-mark-on-light-96.png",
            "width": 96,
            "height": 96
          },
          "192": {
            "path": "logos/sideline360-mark-on-light-192.png",
            "width": 192,
            "height": 192
          },
          "512": {
            "path": "logos/sideline360-mark-on-light-512.png",
            "width": 512,
            "height": 512
          },
          "1024": {
            "path": "logos/sideline360-mark-on-light-1024.png",
            "width": 1024,
            "height": 1024
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.2881,
          "ratioOfFileHeight": 0.2189
        }
      },
      "mark-on-dark": {
        "kind": "mark",
        "transparent": true,
        "backgrounds": [
          "#000000",
          "#081426"
        ],
        "source": "logos/sideline360-mark-on-dark.svg",
        "svg": "logos/sideline360-mark-on-dark.svg",
        "viewBox": [
          0,
          0,
          2048,
          2048
        ],
        "path": "logos/sideline360-mark-on-dark.png",
        "pathFormat": "PNG export",
        "width": 2048,
        "height": 2048,
        "aspectRatio": 1.0,
        "artworkBounds": {
          "x": 246,
          "y": 247,
          "width": 1554,
          "height": 1553
        },
        "artworkAspectRatio": 1.0006,
        "minWidth": 24,
        "minFileWidth": 32,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-mark-on-dark.png",
            "width": 2048,
            "height": 2048
          },
          "24": {
            "path": "logos/sideline360-mark-on-dark-24.png",
            "width": 24,
            "height": 24
          },
          "48": {
            "path": "logos/sideline360-mark-on-dark-48.png",
            "width": 48,
            "height": 48
          },
          "96": {
            "path": "logos/sideline360-mark-on-dark-96.png",
            "width": 96,
            "height": 96
          },
          "192": {
            "path": "logos/sideline360-mark-on-dark-192.png",
            "width": 192,
            "height": 192
          },
          "512": {
            "path": "logos/sideline360-mark-on-dark-512.png",
            "width": 512,
            "height": 512
          },
          "1024": {
            "path": "logos/sideline360-mark-on-dark-1024.png",
            "width": 1024,
            "height": 1024
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-mark-on-dark.png",
            "width": 2048,
            "height": 2048
          },
          "24": {
            "path": "logos/sideline360-mark-on-dark-24.png",
            "width": 24,
            "height": 24
          },
          "48": {
            "path": "logos/sideline360-mark-on-dark-48.png",
            "width": 48,
            "height": 48
          },
          "96": {
            "path": "logos/sideline360-mark-on-dark-96.png",
            "width": 96,
            "height": 96
          },
          "192": {
            "path": "logos/sideline360-mark-on-dark-192.png",
            "width": 192,
            "height": 192
          },
          "512": {
            "path": "logos/sideline360-mark-on-dark-512.png",
            "width": 512,
            "height": 512
          },
          "1024": {
            "path": "logos/sideline360-mark-on-dark-1024.png",
            "width": 1024,
            "height": 1024
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.2881,
          "ratioOfFileHeight": 0.2189
        }
      },
      "wordmark-on-light": {
        "kind": "wordmark",
        "transparent": true,
        "backgrounds": [
          "#FFFFFF",
          "#F4F6F9"
        ],
        "source": "logos/sideline360-wordmark-on-light.svg",
        "svg": "logos/sideline360-wordmark-on-light.svg",
        "viewBox": [
          0,
          0,
          3200,
          1656
        ],
        "path": "logos/sideline360-wordmark-on-light.png",
        "pathFormat": "PNG export",
        "width": 3200,
        "height": 1650,
        "aspectRatio": 1.9324,
        "artworkBounds": {
          "x": 276,
          "y": 401,
          "width": 2661,
          "height": 845
        },
        "artworkAspectRatio": 3.1491,
        "minWidth": 100,
        "minFileWidth": 121,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-wordmark-on-light.png",
            "width": 3200,
            "height": 1650
          },
          "1x": {
            "path": "logos/sideline360-wordmark-on-light@1x.png",
            "width": 320,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-wordmark-on-light@2x.png",
            "width": 640,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-wordmark-on-light@3x.png",
            "width": 960,
            "height": 495
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-wordmark-on-light.png",
            "width": 3200,
            "height": 1650
          },
          "1x": {
            "path": "logos/sideline360-wordmark-on-light@1x.png",
            "width": 320,
            "height": 165
          },
          "2x": {
            "path": "logos/sideline360-wordmark-on-light@2x.png",
            "width": 640,
            "height": 330
          },
          "3x": {
            "path": "logos/sideline360-wordmark-on-light@3x.png",
            "width": 960,
            "height": 495
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.3807,
          "ratioOfFileHeight": 0.1964
        }
      },
      "wordmark-on-dark": {
        "kind": "wordmark",
        "transparent": true,
        "backgrounds": [
          "#000000",
          "#081426"
        ],
        "source": "logos/sideline360-wordmark-on-dark.svg",
        "svg": "logos/sideline360-wordmark-on-dark.svg",
        "viewBox": [
          0,
          0,
          3200,
          1656
        ],
        "path": "logos/sideline360-wordmark-on-dark.png",
        "pathFormat": "PNG export",
        "width": 3200,
        "height": 1656,
        "aspectRatio": 1.9324,
        "artworkBounds": {
          "x": 276,
          "y": 404,
          "width": 2661,
          "height": 845
        },
        "artworkAspectRatio": 3.1491,
        "minWidth": 100,
        "minFileWidth": 121,
        "pngExports": {
          "original": {
            "path": "logos/sideline360-wordmark-on-dark.png",
            "width": 3200,
            "height": 1656
          },
          "1x": {
            "path": "logos/sideline360-wordmark-on-dark@1x.png",
            "width": 320,
            "height": 166
          },
          "2x": {
            "path": "logos/sideline360-wordmark-on-dark@2x.png",
            "width": 640,
            "height": 331
          },
          "3x": {
            "path": "logos/sideline360-wordmark-on-dark@3x.png",
            "width": 960,
            "height": 497
          }
        },
        "files": {
          "original": {
            "path": "logos/sideline360-wordmark-on-dark.png",
            "width": 3200,
            "height": 1656
          },
          "1x": {
            "path": "logos/sideline360-wordmark-on-dark@1x.png",
            "width": 320,
            "height": 166
          },
          "2x": {
            "path": "logos/sideline360-wordmark-on-dark@2x.png",
            "width": 640,
            "height": 331
          },
          "3x": {
            "path": "logos/sideline360-wordmark-on-dark@3x.png",
            "width": 960,
            "height": 497
          }
        },
        "clearSpace": {
          "ratioOfArtworkHeight": 0.3791,
          "ratioOfFileHeight": 0.1932
        }
      }
    }
  },
  "palette": {
    "sideline-blue": "#0069FD",
    "electric-blue": "#0084FF",
    "deep-navy": "#081426",
    "white": "#FFFFFF",
    "black": "#000000",
    "canvas": "#F4F6F9",
    "line": "#E2E8F0",
    "muted": "#526075",
    "slate-700": "#334155",
    "slate-600": "#526075",
    "control-light": "#6D7B8F",
    "blue-700": "#0052CC",
    "blue-100": "#EAF2FF",
    "blue-200": "#9CCBFF",
    "navy-800": "#0F1D33",
    "navy-700": "#162640",
    "navy-600": "#29405F",
    "navy-control": "#7189AA",
    "dark-secondary": "#DCEAFF",
    "dark-muted": "#A9BBD6",
    "amber": "#B8740A",
    "amber-subtle": "#FDF1DC",
    "amber-700": "#8F5700",
    "green": "#146C3B",
    "green-subtle": "#E6F6EC",
    "red": "#D9482B",
    "red-subtle": "#FDECE8",
    "red-700": "#B83219",
    "owner-bg": "#0B0D10",
    "owner-surface": "#12151A",
    "owner-raised": "#181C22",
    "owner-line": "#262B33",
    "owner-lime": "#84CC16",
    "owner-lime-light": "#A3E635",
    "control-border-light": "#838FA1",
    "control-border-dark": "#5C759B"
  },
  "fonts": {
    "display": {
      "web": [
        "Anton",
        "Impact",
        "sans-serif"
      ],
      "native": {
        "400": "Anton-Regular"
      }
    },
    "ui": {
      "web": [
        "Inter",
        "system-ui",
        "sans-serif"
      ],
      "native": {
        "400": "Inter-Regular",
        "600": "Inter-SemiBold",
        "700": "Inter-Bold"
      }
    },
    "mono": {
      "web": [
        "JetBrains Mono",
        "ui-monospace",
        "SFMono-Regular",
        "Menlo",
        "monospace"
      ],
      "native": {
        "400": "JetBrainsMono-Regular",
        "600": "JetBrainsMono-SemiBold"
      }
    }
  },
  "typography": {
    "display": {
      "family": "display",
      "web": {
        "size": 56,
        "lineHeight": 64
      },
      "mobile": {
        "size": 40,
        "lineHeight": 48
      },
      "weight": 400,
      "letterSpacingEm": 0.005,
      "uppercase": true,
      "nativeFont": "Anton-Regular"
    },
    "h1": {
      "family": "display",
      "web": {
        "size": 40,
        "lineHeight": 48
      },
      "mobile": {
        "size": 32,
        "lineHeight": 40
      },
      "weight": 400,
      "letterSpacingEm": 0.01,
      "uppercase": true,
      "nativeFont": "Anton-Regular"
    },
    "h2": {
      "family": "display",
      "web": {
        "size": 32,
        "lineHeight": 40
      },
      "mobile": {
        "size": 28,
        "lineHeight": 36
      },
      "weight": 400,
      "letterSpacingEm": 0.01,
      "uppercase": true,
      "nativeFont": "Anton-Regular"
    },
    "h3": {
      "family": "display",
      "web": {
        "size": 24,
        "lineHeight": 32
      },
      "mobile": {
        "size": 22,
        "lineHeight": 28
      },
      "weight": 400,
      "letterSpacingEm": 0.015,
      "uppercase": true,
      "nativeFont": "Anton-Regular"
    },
    "h4": {
      "family": "display",
      "web": {
        "size": 20,
        "lineHeight": 28
      },
      "mobile": {
        "size": 20,
        "lineHeight": 28
      },
      "weight": 400,
      "letterSpacingEm": 0.015,
      "uppercase": true,
      "nativeFont": "Anton-Regular"
    },
    "title": {
      "family": "ui",
      "web": {
        "size": 18,
        "lineHeight": 24
      },
      "mobile": {
        "size": 18,
        "lineHeight": 24
      },
      "weight": 700,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Bold"
    },
    "body-lg": {
      "family": "ui",
      "web": {
        "size": 18,
        "lineHeight": 28
      },
      "mobile": {
        "size": 18,
        "lineHeight": 28
      },
      "weight": 400,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Regular"
    },
    "body": {
      "family": "ui",
      "web": {
        "size": 16,
        "lineHeight": 24
      },
      "mobile": {
        "size": 16,
        "lineHeight": 24
      },
      "weight": 400,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Regular"
    },
    "body-sm": {
      "family": "ui",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 400,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Regular"
    },
    "caption": {
      "family": "ui",
      "web": {
        "size": 12,
        "lineHeight": 16
      },
      "mobile": {
        "size": 12,
        "lineHeight": 16
      },
      "weight": 400,
      "letterSpacingEm": 0.01,
      "uppercase": false,
      "nativeFont": "Inter-Regular"
    },
    "label": {
      "family": "ui",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 600,
      "letterSpacingEm": 0.01,
      "uppercase": false,
      "nativeFont": "Inter-SemiBold"
    },
    "mono": {
      "family": "mono",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 400,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "JetBrainsMono-Regular"
    },
    "chip": {
      "family": "ui",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 600,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-SemiBold"
    },
    "marker": {
      "family": "ui",
      "web": {
        "size": 12,
        "lineHeight": 16
      },
      "mobile": {
        "size": 12,
        "lineHeight": 16
      },
      "weight": 600,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-SemiBold"
    },
    "snackbar": {
      "family": "ui",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 400,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Regular"
    },
    "snackbar-hint": {
      "family": "ui",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 400,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Regular"
    },
    "snackbar-action": {
      "family": "ui",
      "web": {
        "size": 14,
        "lineHeight": 20
      },
      "mobile": {
        "size": 14,
        "lineHeight": 20
      },
      "weight": 700,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Bold"
    },
    "badge": {
      "family": "ui",
      "web": {
        "size": 12,
        "lineHeight": 16
      },
      "mobile": {
        "size": 12,
        "lineHeight": 16
      },
      "weight": 700,
      "letterSpacingEm": 0,
      "uppercase": false,
      "nativeFont": "Inter-Bold"
    }
  },
  "spacing": {
    "0": 0,
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 20,
    "6": 24,
    "8": 32,
    "10": 40,
    "12": 48,
    "16": 64,
    "20": 80
  },
  "space": {
    "none": 0,
    "xs": 4,
    "sm": 8,
    "md": 16,
    "lg": 24,
    "xl": 32,
    "xxl": 48
  },
  "radius": {
    "none": 0,
    "sm": 6,
    "md": 10,
    "lg": 14,
    "xl": 20,
    "pill": 9999,
    "sheet": 24
  },
  "border": {
    "hairline": 1,
    "strong": 2,
    "focus": 3,
    "focus-offset": 2,
    "badge-ring": 2
  },
  "focus": {
    "ring": {
      "width": 3,
      "offset": 2,
      "color": "#0084FF"
    }
  },
  "zIndex": {
    "base": 0,
    "raised": 10,
    "sticky": 100,
    "dropdown": 200,
    "drawer": 300,
    "overlay": 400,
    "modal": 500,
    "toast": 600,
    "tooltip": 700
  },
  "size": {
    "touch-target-min": 44,
    "control-height": 44,
    "icon-sm": 16,
    "icon-md": 20,
    "icon-lg": 24,
    "safe-area-padding": 16
  },
  "motion": {
    "duration": {
      "instant": 0,
      "press-in": 80,
      "press-out": 150,
      "fast": 120,
      "standard": 220,
      "emphasised": 320,
      "exit": 200,
      "attention": 600,
      "min-loading": 300,
      "snackbar": 6000,
      "snackbar-a11y": 10000,
      "shimmer": 1200,
      "normal": 220,
      "slow": 320
    },
    "delay": {
      "pending": 300,
      "loading": 400,
      "attention": 300
    },
    "easing": {
      "standard": [
        0.2,
        0,
        0,
        1
      ],
      "enter": [
        0.05,
        0.7,
        0.1,
        1
      ],
      "exit": [
        0.3,
        0,
        0.8,
        0.15
      ],
      "linear": [
        0,
        0,
        1,
        1
      ]
    },
    "spring": {
      "snappy": {
        "duration": 300,
        "dampingRatio": 0.9,
        "cssDuration": 220,
        "cssEasing": [
          0.2,
          0,
          0,
          1
        ]
      },
      "gentle": {
        "duration": 450,
        "dampingRatio": 1,
        "cssDuration": 320,
        "cssEasing": [
          0.2,
          0,
          0,
          1
        ]
      },
      "sheet": {
        "duration": 400,
        "dampingRatio": 0.9,
        "cssDuration": 320,
        "cssEasing": [
          0.05,
          0.7,
          0.1,
          1
        ]
      }
    },
    "press": {
      "scale": {
        "button": 0.97,
        "card": 0.985
      }
    },
    "disabled": {
      "opacity": 0.5
    },
    "attention": {
      "iterations": 2
    },
    "reduced": {
      "crossfade": 220,
      "movement": 0,
      "scale": 1
    }
  },
  "scrim": {
    "light": 0.45,
    "dark": 0.6,
    "owner": 0.6
  },
  "breakpoints": {
    "mobile": 0,
    "tablet": 768,
    "desktop": 1024,
    "wide": 1440
  },
  "grid": {
    "mobile": {
      "columns": 4,
      "gutter": 16,
      "margin": 16,
      "maxWidth": 1280
    },
    "tablet": {
      "columns": 8,
      "gutter": 24,
      "margin": 24,
      "maxWidth": 1280
    },
    "desktop": {
      "columns": 12,
      "gutter": 24,
      "margin": 32,
      "maxWidth": 1280
    },
    "wide": {
      "columns": 12,
      "gutter": 32,
      "margin": 48,
      "maxWidth": 1440
    }
  },
  "themes": {
    "light": {
      "colors": {
        "bg": "#F4F6F9",
        "surface": "#FFFFFF",
        "surface-raised": "#FFFFFF",
        "text-primary": "#081426",
        "text-secondary": "#334155",
        "text-muted": "#526075",
        "border": "#E2E8F0",
        "border-subtle": "#E2E8F0",
        "border-control": "#838FA1",
        "border-control-hover": "#6D7B8F",
        "border-control-focus": "#0084FF",
        "border-control-error": "#B83219",
        "border-control-disabled": "#E2E8F0",
        "input-border": "#838FA1",
        "checkbox-border": "#838FA1",
        "radio-border": "#838FA1",
        "toggle-off": "#838FA1",
        "toggle-off-border": "#838FA1",
        "toggle-off-thumb": "#FFFFFF",
        "toggle-off-hover": "#6D7B8F",
        "toggle-on": "#0069FD",
        "toggle-on-border": "#0069FD",
        "toggle-on-thumb": "#FFFFFF",
        "choice-checked": "#0069FD",
        "choice-checked-indicator": "#FFFFFF",
        "toggle-disabled": "#E2E8F0",
        "toggle-disabled-thumb": "#526075",
        "border-strong": "#6D7B8F",
        "primary": "#0069FD",
        "primary-hover": "#005CDF",
        "primary-pressed": "#0054CA",
        "primary-border": "#0069FD",
        "primary-subtle": "#EAF2FF",
        "on-primary": "#FFFFFF",
        "accent": "#0084FF",
        "on-accent": "#FFFFFF",
        "accent-subtle": "#EAF2FF",
        "secondary": "#0084FF",
        "link": "#0052CC",
        "focus-ring": "#0084FF",
        "brand-surface": "#081426",
        "on-brand-surface": "#FFFFFF",
        "logo-contrast": "#000000",
        "overlay": "#08142673",
        "disabled-bg": "#E2E8F0",
        "disabled-text": "#526075",
        "success": "#146C3B",
        "success-subtle": "#E6F6EC",
        "warning": "#8F5700",
        "warning-subtle": "#FDF1DC",
        "danger": "#B83219",
        "danger-subtle": "#FDECE8",
        "info": "#0052CC",
        "info-subtle": "#EAF2FF",
        "on-success": "#FFFFFF",
        "on-warning": "#FFFFFF",
        "on-danger": "#FFFFFF",
        "on-info": "#FFFFFF",
        "button-primary-pressed": "#0054CA",
        "button-primary-pressed-text": "#FFFFFF",
        "button-primary-disabled": "#E2E8F0",
        "button-primary-disabled-text": "#526075",
        "surface-hover": "#EDF1F6",
        "surface-pressed": "#E8EDF3",
        "surface-pressed-text": "#081426",
        "surface-disabled": "#F4F6F9",
        "surface-disabled-text": "#526075",
        "accent-button": "#0069FD",
        "accent-button-hover": "#005CDF",
        "accent-button-pressed": "#0054CA",
        "on-accent-button": "#FFFFFF",
        "chip-not-going": "#EDF1F6",
        "chip-not-going-pressed": "#E2E8F0",
        "chip-not-going-text": "#334155",
        "chip-not-going-border": "#6D7B8F",
        "chip-not-going-icon": "#334155",
        "marker-time-changed": "#FDF1DC",
        "marker-time-changed-text": "#8F5700",
        "marker-time-changed-border": "#8F5700",
        "marker-time-changed-highlight": "#FBE3B8",
        "marker-updated": "#EAF2FF",
        "marker-updated-text": "#0052CC",
        "marker-updated-border": "#0052CC",
        "snackbar": "#081426",
        "snackbar-text": "#FFFFFF",
        "snackbar-hint": "#DCEAFF",
        "snackbar-action": "#9CCBFF",
        "snackbar-action-pressed": "#162640",
        "snackbar-border": "#081426",
        "sheet-scrim-color": "#081426",
        "badge": "#B83219",
        "badge-text": "#FFFFFF",
        "badge-ring": "#FFFFFF",
        "badge-ring-surface": "#FFFFFF",
        "primary-subtle-pressed": "#DEEBFF",
        "primary-subtle-pressed-text": "#0054CA",
        "primary-subtle-pressed-icon": "#0054CA",
        "primary-subtle-pressed-border": "#0054CA",
        "accent-subtle-pressed": "#DEEBFF",
        "accent-subtle-pressed-text": "#0054CA",
        "accent-subtle-pressed-icon": "#0054CA",
        "accent-subtle-pressed-border": "#0054CA",
        "button-neutral-pressed": "#E6EBF2",
        "button-neutral-pressed-text": "#081426",
        "button-neutral-pressed-icon": "#081426",
        "button-neutral-pressed-border": "#6D7B8F",
        "link-pressed": "#DEEBFF",
        "link-pressed-text": "#0052CC",
        "link-pressed-icon": "#0052CC",
        "chip-going-pressed": "#D8F0E2",
        "chip-going-pressed-text": "#146C3B",
        "chip-going-pressed-icon": "#146C3B",
        "chip-going-pressed-border": "#146C3B",
        "chip-primary-pressed": "#DEEBFF",
        "chip-primary-pressed-text": "#0054CA",
        "chip-primary-pressed-icon": "#0054CA",
        "chip-primary-pressed-border": "#0054CA",
        "chip-warning-pressed": "#FCE9CC",
        "chip-warning-pressed-text": "#8F5700",
        "chip-warning-pressed-icon": "#8F5700",
        "chip-warning-pressed-border": "#8F5700",
        "chip-danger-pressed": "#FCE5E0",
        "chip-danger-pressed-text": "#B83219",
        "chip-danger-pressed-icon": "#B83219",
        "chip-danger-pressed-border": "#B83219",
        "chip-info-pressed": "#DEEBFF",
        "chip-info-pressed-text": "#0052CC",
        "chip-info-pressed-icon": "#0052CC",
        "chip-info-pressed-border": "#0052CC",
        "segment-pressed": "#CBD5E1",
        "segment-pressed-text": "#334155",
        "segment-pressed-icon": "#334155",
        "tab-pressed": "#E6EBF2",
        "tab-pressed-text": "#526075",
        "tab-pressed-icon": "#526075",
        "list-row-pressed": "#E8EDF3",
        "list-row-pressed-text": "#081426",
        "list-row-pressed-icon": "#081426",
        "brand-surface-pressed": "#212C3C",
        "brand-surface-pressed-text": "#FFFFFF",
        "brand-surface-pressed-icon": "#FFFFFF",
        "brand-control": "#172233",
        "brand-control-text": "#FFFFFF",
        "brand-control-pressed": "#303A49",
        "brand-control-pressed-text": "#FFFFFF",
        "brand-control-pressed-icon": "#FFFFFF",
        "brand-control-pressed-border": "#FFFFFF",
        "list-row-pressed-secondary": "#334155",
        "list-row-pressed-muted": "#526075",
        "brand-surface-pressed-secondary": "#DCEAFF"
      },
      "elevation": {
        "none": {
          "color": "#081426",
          "offsetX": 0,
          "offsetY": 0,
          "blur": 0,
          "spread": 0,
          "opacity": 0,
          "elevation": 0
        },
        "sm": {
          "color": "#081426",
          "offsetX": 0,
          "offsetY": 1,
          "blur": 2,
          "spread": 0,
          "opacity": 0.04,
          "elevation": 1
        },
        "md": {
          "color": "#081426",
          "offsetX": 0,
          "offsetY": 4,
          "blur": 12,
          "spread": 0,
          "opacity": 0.1,
          "elevation": 3
        },
        "lg": {
          "color": "#081426",
          "offsetX": 0,
          "offsetY": 12,
          "blur": 24,
          "spread": 0,
          "opacity": 0.16,
          "elevation": 6
        },
        "xl": {
          "color": "#081426",
          "offsetX": 0,
          "offsetY": 24,
          "blur": 60,
          "spread": 0,
          "opacity": 0.24,
          "elevation": 12
        }
      }
    },
    "dark": {
      "colors": {
        "bg": "#081426",
        "surface": "#0F1D33",
        "surface-raised": "#162640",
        "text-primary": "#FFFFFF",
        "text-secondary": "#DCEAFF",
        "text-muted": "#A9BBD6",
        "border": "#29405F",
        "border-subtle": "#29405F",
        "border-control": "#5C759B",
        "border-control-hover": "#7189AA",
        "border-control-focus": "#0084FF",
        "border-control-error": "#FFB4A3",
        "border-control-disabled": "#29405F",
        "input-border": "#5C759B",
        "checkbox-border": "#5C759B",
        "radio-border": "#5C759B",
        "toggle-off": "#5C759B",
        "toggle-off-border": "#5C759B",
        "toggle-off-thumb": "#FFFFFF",
        "toggle-off-hover": "#7189AA",
        "toggle-on": "#0069FD",
        "toggle-on-border": "#0069FD",
        "toggle-on-thumb": "#FFFFFF",
        "choice-checked": "#0069FD",
        "choice-checked-indicator": "#FFFFFF",
        "toggle-disabled": "#162640",
        "toggle-disabled-thumb": "#A9BBD6",
        "border-strong": "#7189AA",
        "primary": "#0069FD",
        "primary-hover": "#005CDF",
        "primary-pressed": "#0054CA",
        "primary-border": "#0069FD",
        "primary-subtle": "#16345F",
        "on-primary": "#FFFFFF",
        "accent": "#0084FF",
        "on-accent": "#FFFFFF",
        "accent-subtle": "#122848",
        "secondary": "#0084FF",
        "link": "#9CCBFF",
        "focus-ring": "#0084FF",
        "brand-surface": "#081426",
        "on-brand-surface": "#FFFFFF",
        "logo-contrast": "#FFFFFF",
        "overlay": "#00000099",
        "disabled-bg": "#162640",
        "disabled-text": "#A9BBD6",
        "success": "#A7F3C4",
        "success-subtle": "#123524",
        "warning": "#FCD38D",
        "warning-subtle": "#3A2A12",
        "danger": "#FFB4A3",
        "danger-subtle": "#451A14",
        "info": "#BFDBFE",
        "info-subtle": "#16345F",
        "on-success": "#000000",
        "on-warning": "#000000",
        "on-danger": "#000000",
        "on-info": "#000000",
        "button-primary-pressed": "#0054CA",
        "button-primary-pressed-text": "#FFFFFF",
        "button-primary-disabled": "#162640",
        "button-primary-disabled-text": "#A9BBD6",
        "surface-hover": "#1B2C48",
        "surface-pressed": "#223553",
        "surface-pressed-text": "#FFFFFF",
        "surface-disabled": "#0F1D33",
        "surface-disabled-text": "#A9BBD6",
        "accent-button": "#0069FD",
        "accent-button-hover": "#005CDF",
        "accent-button-pressed": "#0054CA",
        "on-accent-button": "#FFFFFF",
        "chip-not-going": "#1B2C48",
        "chip-not-going-pressed": "#223553",
        "chip-not-going-text": "#DCEAFF",
        "chip-not-going-border": "#7189AA",
        "chip-not-going-icon": "#DCEAFF",
        "marker-time-changed": "#3A2A12",
        "marker-time-changed-text": "#FCD38D",
        "marker-time-changed-border": "#FCD38D",
        "marker-time-changed-highlight": "#4D3514",
        "marker-updated": "#16345F",
        "marker-updated-text": "#BFDBFE",
        "marker-updated-border": "#BFDBFE",
        "snackbar": "#1E3252",
        "snackbar-text": "#FFFFFF",
        "snackbar-hint": "#DCEAFF",
        "snackbar-action": "#BFDBFE",
        "snackbar-action-pressed": "#12213A",
        "snackbar-border": "#7189AA",
        "sheet-scrim-color": "#000000",
        "badge": "#B83219",
        "badge-text": "#FFFFFF",
        "badge-ring": "#FFFFFF",
        "badge-ring-surface": "#FFFFFF",
        "primary-subtle-pressed": "#193A62",
        "primary-subtle-pressed-text": "#9CCBFF",
        "primary-subtle-pressed-icon": "#9CCBFF",
        "primary-subtle-pressed-border": "#9CCBFF",
        "accent-subtle-pressed": "#193A62",
        "accent-subtle-pressed-text": "#9CCBFF",
        "accent-subtle-pressed-icon": "#9CCBFF",
        "accent-subtle-pressed-border": "#9CCBFF",
        "button-neutral-pressed": "#223553",
        "button-neutral-pressed-text": "#FFFFFF",
        "button-neutral-pressed-icon": "#FFFFFF",
        "button-neutral-pressed-border": "#7189AA",
        "link-pressed": "#193A62",
        "link-pressed-text": "#9CCBFF",
        "link-pressed-icon": "#9CCBFF",
        "chip-going-pressed": "#193F2D",
        "chip-going-pressed-text": "#A7F3C4",
        "chip-going-pressed-icon": "#A7F3C4",
        "chip-going-pressed-border": "#A7F3C4",
        "chip-primary-pressed": "#193A62",
        "chip-primary-pressed-text": "#9CCBFF",
        "chip-primary-pressed-icon": "#9CCBFF",
        "chip-primary-pressed-border": "#9CCBFF",
        "chip-warning-pressed": "#44321A",
        "chip-warning-pressed-text": "#FCD38D",
        "chip-warning-pressed-icon": "#FCD38D",
        "chip-warning-pressed-border": "#FCD38D",
        "chip-danger-pressed": "#52231B",
        "chip-danger-pressed-text": "#FFB4A3",
        "chip-danger-pressed-icon": "#FFB4A3",
        "chip-danger-pressed-border": "#FFB4A3",
        "chip-info-pressed": "#193A62",
        "chip-info-pressed-text": "#BFDBFE",
        "chip-info-pressed-icon": "#BFDBFE",
        "chip-info-pressed-border": "#BFDBFE",
        "segment-pressed": "#263A58",
        "segment-pressed-text": "#DCEAFF",
        "segment-pressed-icon": "#DCEAFF",
        "tab-pressed": "#223553",
        "tab-pressed-text": "#A9BBD6",
        "tab-pressed-icon": "#A9BBD6",
        "list-row-pressed": "#223553",
        "list-row-pressed-text": "#FFFFFF",
        "list-row-pressed-icon": "#FFFFFF",
        "brand-surface-pressed": "#212C3C",
        "brand-surface-pressed-text": "#FFFFFF",
        "brand-surface-pressed-icon": "#FFFFFF",
        "brand-control": "#172233",
        "brand-control-text": "#FFFFFF",
        "brand-control-pressed": "#303A49",
        "brand-control-pressed-text": "#FFFFFF",
        "brand-control-pressed-icon": "#FFFFFF",
        "brand-control-pressed-border": "#FFFFFF",
        "list-row-pressed-secondary": "#DCEAFF",
        "list-row-pressed-muted": "#A9BBD6",
        "brand-surface-pressed-secondary": "#DCEAFF"
      },
      "elevation": {
        "none": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 0,
          "blur": 0,
          "spread": 0,
          "opacity": 0,
          "elevation": 0
        },
        "sm": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 1,
          "blur": 2,
          "spread": 0,
          "opacity": 0.3,
          "elevation": 1
        },
        "md": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 4,
          "blur": 12,
          "spread": 0,
          "opacity": 0.4,
          "elevation": 3
        },
        "lg": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 12,
          "blur": 24,
          "spread": 0,
          "opacity": 0.5,
          "elevation": 6
        },
        "xl": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 24,
          "blur": 60,
          "spread": 0,
          "opacity": 0.6,
          "elevation": 12
        }
      }
    },
    "owner": {
      "colors": {
        "bg": "#0B0D10",
        "surface": "#12151A",
        "surface-raised": "#181C22",
        "text-primary": "#F3F4F6",
        "text-secondary": "#C3CAD3",
        "text-muted": "#A3ACB8",
        "border": "#262B33",
        "border-subtle": "#262B33",
        "border-control": "#7C8796",
        "border-control-hover": "#A3ACB8",
        "border-control-focus": "#A3E635",
        "border-control-error": "#FFB4A3",
        "border-control-disabled": "#262B33",
        "input-border": "#7C8796",
        "checkbox-border": "#7C8796",
        "radio-border": "#7C8796",
        "toggle-off": "#7C8796",
        "toggle-off-border": "#7C8796",
        "toggle-off-thumb": "#FFFFFF",
        "toggle-off-hover": "#7C8796",
        "toggle-on": "#84CC16",
        "toggle-on-border": "#84CC16",
        "toggle-on-thumb": "#0B0D10",
        "choice-checked": "#84CC16",
        "choice-checked-indicator": "#0B0D10",
        "toggle-disabled": "#162640",
        "toggle-disabled-thumb": "#A9BBD6",
        "border-strong": "#7C8796",
        "primary": "#84CC16",
        "primary-hover": "#93D232",
        "primary-pressed": "#9DD645",
        "primary-border": "#84CC16",
        "primary-subtle": "#16200C",
        "on-primary": "#0B0D10",
        "accent": "#A3E635",
        "on-accent": "#0B0D10",
        "accent-subtle": "#16200C",
        "secondary": "#A3E635",
        "link": "#A3E635",
        "focus-ring": "#A3E635",
        "brand-surface": "#12151A",
        "on-brand-surface": "#FFFFFF",
        "logo-contrast": "#FFFFFF",
        "overlay": "#00000099",
        "disabled-bg": "#162640",
        "disabled-text": "#A9BBD6",
        "success": "#A7F3C4",
        "success-subtle": "#123524",
        "warning": "#FCD38D",
        "warning-subtle": "#3A2A12",
        "danger": "#FFB4A3",
        "danger-subtle": "#451A14",
        "info": "#BFDBFE",
        "info-subtle": "#16345F",
        "on-success": "#000000",
        "on-warning": "#000000",
        "on-danger": "#000000",
        "on-info": "#000000",
        "button-primary-pressed": "#9DD645",
        "button-primary-pressed-text": "#0B0D10",
        "button-primary-disabled": "#162640",
        "button-primary-disabled-text": "#A9BBD6",
        "surface-hover": "#20252D",
        "surface-pressed": "#262C35",
        "surface-pressed-text": "#F3F4F6",
        "surface-disabled": "#12151A",
        "surface-disabled-text": "#A3ACB8",
        "accent-button": "#84CC16",
        "accent-button-hover": "#93D232",
        "accent-button-pressed": "#9DD645",
        "on-accent-button": "#0B0D10",
        "chip-not-going": "#20252D",
        "chip-not-going-pressed": "#2B313B",
        "chip-not-going-text": "#C3CAD3",
        "chip-not-going-border": "#7C8796",
        "chip-not-going-icon": "#C3CAD3",
        "marker-time-changed": "#3A2A12",
        "marker-time-changed-text": "#FCD38D",
        "marker-time-changed-border": "#FCD38D",
        "marker-time-changed-highlight": "#4D3514",
        "marker-updated": "#16345F",
        "marker-updated-text": "#BFDBFE",
        "marker-updated-border": "#BFDBFE",
        "snackbar": "#262B33",
        "snackbar-text": "#FFFFFF",
        "snackbar-hint": "#DCEAFF",
        "snackbar-action": "#A3E635",
        "snackbar-action-pressed": "#181C22",
        "snackbar-border": "#7C8796",
        "sheet-scrim-color": "#000000",
        "badge": "#B83219",
        "badge-text": "#FFFFFF",
        "badge-ring": "#FFFFFF",
        "badge-ring-surface": "#FFFFFF",
        "primary-subtle-pressed": "#223014",
        "primary-subtle-pressed-text": "#A3E635",
        "primary-subtle-pressed-icon": "#A3E635",
        "primary-subtle-pressed-border": "#A3E635",
        "accent-subtle-pressed": "#223014",
        "accent-subtle-pressed-text": "#A3E635",
        "accent-subtle-pressed-icon": "#A3E635",
        "accent-subtle-pressed-border": "#A3E635",
        "button-neutral-pressed": "#262C35",
        "button-neutral-pressed-text": "#F3F4F6",
        "button-neutral-pressed-icon": "#F3F4F6",
        "button-neutral-pressed-border": "#A3ACB8",
        "link-pressed": "#223014",
        "link-pressed-text": "#A3E635",
        "link-pressed-icon": "#A3E635",
        "chip-going-pressed": "#193F2D",
        "chip-going-pressed-text": "#A7F3C4",
        "chip-going-pressed-icon": "#A7F3C4",
        "chip-going-pressed-border": "#A7F3C4",
        "chip-primary-pressed": "#223014",
        "chip-primary-pressed-text": "#A3E635",
        "chip-primary-pressed-icon": "#A3E635",
        "chip-primary-pressed-border": "#A3E635",
        "chip-warning-pressed": "#44321A",
        "chip-warning-pressed-text": "#FCD38D",
        "chip-warning-pressed-icon": "#FCD38D",
        "chip-warning-pressed-border": "#FCD38D",
        "chip-danger-pressed": "#52231B",
        "chip-danger-pressed-text": "#FFB4A3",
        "chip-danger-pressed-icon": "#FFB4A3",
        "chip-danger-pressed-border": "#FFB4A3",
        "chip-info-pressed": "#223014",
        "chip-info-pressed-text": "#BFDBFE",
        "chip-info-pressed-icon": "#BFDBFE",
        "chip-info-pressed-border": "#BFDBFE",
        "segment-pressed": "#2B313B",
        "segment-pressed-text": "#C3CAD3",
        "segment-pressed-icon": "#C3CAD3",
        "tab-pressed": "#262C35",
        "tab-pressed-text": "#A3ACB8",
        "tab-pressed-icon": "#A3ACB8",
        "list-row-pressed": "#262C35",
        "list-row-pressed-text": "#F3F4F6",
        "list-row-pressed-icon": "#F3F4F6",
        "brand-surface-pressed": "#2A2C31",
        "brand-surface-pressed-text": "#FFFFFF",
        "brand-surface-pressed-icon": "#FFFFFF",
        "brand-control": "#202328",
        "brand-control-text": "#FFFFFF",
        "brand-control-pressed": "#383A3F",
        "brand-control-pressed-text": "#FFFFFF",
        "brand-control-pressed-icon": "#FFFFFF",
        "brand-control-pressed-border": "#FFFFFF",
        "list-row-pressed-secondary": "#C3CAD3",
        "list-row-pressed-muted": "#A3ACB8",
        "brand-surface-pressed-secondary": "#C3CAD3"
      },
      "elevation": {
        "none": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 0,
          "blur": 0,
          "spread": 0,
          "opacity": 0,
          "elevation": 0
        },
        "sm": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 1,
          "blur": 2,
          "spread": 0,
          "opacity": 0.3,
          "elevation": 1
        },
        "md": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 4,
          "blur": 12,
          "spread": 0,
          "opacity": 0.4,
          "elevation": 3
        },
        "lg": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 12,
          "blur": 24,
          "spread": 0,
          "opacity": 0.5,
          "elevation": 6
        },
        "xl": {
          "color": "#000000",
          "offsetX": 0,
          "offsetY": 24,
          "blur": 60,
          "spread": 0,
          "opacity": 0.6,
          "elevation": 12
        }
      }
    }
  },
  "orgRules": {
    "textContrast": 4.5,
    "uiContrast": 3,
    "darkMaxLuminance": 0.1,
    "blueHueMin": 190,
    "blueHueMax": 250,
    "blueMaxLuminance": 0.45,
    "hoverMix": 0.12,
    "pressedMix": 0.2,
    "algorithmVersion": "1.4.0",
    "respectRequestedMode": true,
    "surfacesFromBaseTheme": true,
    "neutralMaxChroma": 0.16
  },
  "validation": {
    "hexPattern": "^#[0-9A-Fa-f]{6}$",
    "allowedMimeTypes": [
      "image/png",
      "image/svg+xml"
    ],
    "maxBytes": 1048576,
    "logoMinWidth": 480,
    "logoMinHeight": 120,
    "markMinWidth": 256,
    "markMinHeight": 256,
    "maxDimension": 4096,
    "themeModes": [
      "light",
      "dark"
    ]
  }
};

// Explicit color keys are inferred from the generated light palette only for names.
export type ColorRole = keyof typeof raw.themes.light.colors;
export type ElevationRole = keyof typeof raw.themes.light.elevation;
export type TypeRole = keyof typeof raw.typography;
export type Breakpoint = keyof typeof raw.breakpoints;
export type Colors = Record<ColorRole, Hex>;

export interface BorderColors {
  subtle: Hex;
  control: Hex;
  controlHover: Hex;
  controlFocus: Hex;
  controlError: Hex;
  controlDisabled: Hex;
}
function borderColors(c: Colors): BorderColors {
  return {
    subtle: c["border-subtle"],
    control: c["border-control"],
    controlHover: c["border-control-hover"],
    controlFocus: c["border-control-focus"],
    controlError: c["border-control-error"],
    controlDisabled: c["border-control-disabled"]
  };
}

export interface Theme {
  name: ThemeName;
  mode: Mode;
  colors: Colors;
  elevation: Record<ElevationRole, ShadowToken>;
  fonts: typeof raw.fonts;
  typography: Record<TypeRole, TypeToken>;
  spacing: typeof raw.spacing;
  space: typeof raw.space;
  radius: typeof raw.radius;
  /** Shared border widths plus the semantic border colors for this theme. */
  border: typeof raw.border & BorderColors;
  focus: { ring: { width: number; offset: number; color: Hex } };
  zIndex: typeof raw.zIndex;
  size: typeof raw.size;
  /** Starting values, tuned in testing; owned by Interaction Designer. */
  motion: typeof raw.motion;
  breakpoints: typeof raw.breakpoints;
  grid: Record<Breakpoint, GridToken>;
}

export const tokens = raw;
/** Logo asset paths are relative to the design-token package root. */
export const logos = raw.logos;
export const palette = raw.palette;
export const orgRules = raw.orgRules;
export const brandingValidation = raw.validation;
export const defaultMode: Mode = "light";

const BLUE = raw.palette["sideline-blue"];
const ELECTRIC = raw.palette["electric-blue"];
const WHITE = raw.palette.white;
const BLACK = raw.palette.black;

function copyTheme(name: ThemeName): Theme {
  const t = raw.themes[name];
  const colors = { ...t.colors } as Colors;
  const elevation = Object.fromEntries(
    Object.entries(t.elevation).map(([k, v]) => [k, { ...v }])
  ) as Record<ElevationRole, ShadowToken>;
  return {
    name,
    mode: name === "light" ? "light" : "dark",
    colors, elevation,
    fonts: raw.fonts,
    typography: raw.typography as Record<TypeRole, TypeToken>,
    spacing: raw.spacing,
    space: raw.space,
    radius: raw.radius,
    focus: { ring: { ...raw.focus.ring, color: colors["focus-ring"] } },
    border: { ...raw.border, ...borderColors(colors) },
    zIndex: raw.zIndex,
    size: raw.size,
    motion: raw.motion,
    breakpoints: raw.breakpoints,
    grid: raw.grid
  };
}

export function getTheme(name: ThemeName = defaultMode): Theme {
  return copyTheme(name);
}
export const themes = {
  light: getTheme("light"),
  dark: getTheme("dark"),
  owner: getTheme("owner")
};
export const theme = themes.light;

/** Strict stored format: # followed by exactly six hexadecimal digits. */
export function isHex(value: unknown): value is Hex {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value);
}
export function normalizeHex(value: string): Hex {
  if (!isHex(value)) throw new Error("Expected an opaque #RRGGBB color.");
  return value.toUpperCase();
}
function rgb(value: Hex): [number, number, number] {
  const h = normalizeHex(value);
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
export function relativeLuminance(value: Hex): number {
  const [r, g, b] = rgb(value).map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: Hex, b: Hex): number {
  const x = relativeLuminance(a), y = relativeLuminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function meetsAA(foreground: Hex, background: Hex, kind: "text" | "ui" = "text"): boolean {
  return contrastRatio(foreground, background) >= (kind === "text" ? orgRules.textContrast : orgRules.uiContrast);
}
export function chroma(value: Hex): number {
  const c = rgb(value);
  return (Math.max(...c) - Math.min(...c)) / 255;
}
export function hue(value: Hex): number {
  const [r, g, b] = rgb(value).map(v => v / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}
export function isDark(value: Hex): boolean {
  return relativeLuminance(value) <= orgRules.darkMaxLuminance;
}
export function isNeutral(value: Hex): boolean {
  return chroma(value) < orgRules.neutralMaxChroma;
}
export function isBlue(value: Hex): boolean {
  const c = normalizeHex(value);
  const h = hue(c);
  return c === BLUE || c === ELECTRIC ||
    (chroma(c) >= orgRules.neutralMaxChroma && h >= orgRules.blueHueMin &&
      h <= orgRules.blueHueMax && relativeLuminance(c) <= orgRules.blueMaxLuminance);
}
export function requiresWhiteText(value: Hex): boolean {
  return isBlue(value) || isDark(value);
}
/** Returns null when no permitted text color meets WCAG AA. */
export function getOnColor(background: Hex): Hex | null {
  if (meetsAA(WHITE, background)) return WHITE;
  if (requiresWhiteText(background)) return null;
  return meetsAA(BLACK, background) ? "#000000" : null;
}
/** Linear sRGB-channel interpolation; amount 0 returns a, amount 1 returns b. */
export function mix(a: Hex, b: Hex, amount: number): Hex {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) =>
    Math.round(v + ((y[i] as number) - v) * amount).toString(16).padStart(2, "0")
  ).join("").toUpperCase();
}
function allContrast(fg: Hex, backgrounds: Hex[], ratio: number): boolean {
  return backgrounds.every(bg => contrastRatio(fg, bg) >= ratio);
}
export type OrgRule = "default" | "club-colors";

export interface OrgTheme extends Theme {
  requestedMode: Mode;
  org: {
    primary: Hex;
    secondary: Hex;
    rule: OrgRule;
    primaryFallback: boolean;
    accentFallback: boolean;
    warnings: string[];
  };
}

export function resolvePreferredMode(userMode?: Mode | null, workspaceDefault?: Mode | null): Mode {
  return userMode ?? workspaceDefault ?? defaultMode;
}

export function buildOrgTheme(
  primary?: string | null,
  secondary?: string | null,
  mode: Mode = defaultMode
): OrgTheme {
  if (mode !== "light" && mode !== "dark") {
    throw new Error("Organization themes support only light or dark mode. Use getTheme('owner') for Owner Portal.");
  }
  const warnings: string[] = [];
  const missing = (v: unknown) => v === null || v === undefined;
  const readColor = (v: string | null | undefined, fallback: Hex, field: string): Hex => {
    if (missing(v)) return fallback;
    if (!isHex(v)) {
      warnings.push(field + ": invalid color; Sideline default used.");
      return fallback;
    }
    return v.toUpperCase();
  };
  const p = readColor(primary, BLUE, "brand_primary_hex");
  const s = readColor(secondary, ELECTRIC, "brand_secondary_hex");

  const rule: OrgRule = !isHex(primary) && !isHex(secondary) ? "default" : "club-colors";
  const base = copyTheme(mode);

  if (rule === "default" || (p === BLUE && s === ELECTRIC)) {
    return {
      ...base, requestedMode: mode,
      org: { primary: p, secondary: s, rule, primaryFallback: false, accentFallback: false, warnings }
    };
  }

  // Club colors never change the selected mode or the base page and surface colors.
  const c = base.colors;
  const surfaces = [c.bg, c.surface, c["surface-raised"]];

  // Standalone branding chrome, such as a branded header or scoreboard.
  const chrome = [p, s].find(color => isDark(color));
  if (chrome) {
    c["brand-surface"] = chrome;
    c["on-brand-surface"] = WHITE;
  }

  let fill = p;
  let on = getOnColor(p);
  let primaryFallback = false;
  if (on === null) {
    warnings.push("Primary button: club color has no permitted text color at 4.5:1; Sideline Blue used.");
    primaryFallback = true;
  } else if (!allContrast(p, surfaces, orgRules.uiContrast)) {
    warnings.push("Primary button: club color is below 3:1 against surrounding surfaces; Sideline Blue used.");
    primaryFallback = true;
  }
  if (primaryFallback) {
    fill = BLUE;
    on = WHITE;
  }
  const foreground = on ?? WHITE;
  c.primary = fill;
  c["on-primary"] = foreground;
  // Hover and pressed states never lighten organization or Sideline buttons.
  const darker = (amount: number): Hex => {
    for (let step = 20; step > 0; step--) {
      const next = mix(fill, BLACK, amount * step / 20);
      if (meetsAA(foreground, next)) return next;
    }
    return fill;
  };
  c["primary-hover"] = darker(orgRules.hoverMix);
  c["primary-pressed"] = darker(orgRules.pressedMix);
  c["primary-border"] = fill;

  const clubAccent = [s, p].find(a => allContrast(a, surfaces, orgRules.uiContrast));
  const accentFallback = clubAccent === undefined;
  const accent = clubAccent ?? ELECTRIC;
  if (accentFallback) {
    warnings.push("Accent: club colors are below 3:1 against surrounding surfaces; Electric Blue used.");
  } else if (accent !== s) {
    warnings.push("Accent: secondary club color is below 3:1; club primary used instead.");
  }
  c.accent = accent;
  c["on-accent"] = getOnColor(accent) ?? WHITE;
  c.secondary = s;

  const defaultLink = base.colors.link;
  c.link = [p, s].find(a => allContrast(a, surfaces, orgRules.textContrast)) ?? defaultLink;
  // Focus stays Electric Blue across Light, Dark, and organization themes.
  c["focus-ring"] = ELECTRIC;
  c["border-control-focus"] = c["focus-ring"];

  const boundaries = [
    c["focus-ring"], c["border-control-hover"], c["border-control-error"], c["chip-not-going-border"]
  ];
  const subtle = (color: Hex): Hex => {
    const amount = mode === "dark" ? 0.12 : 0.08;
    for (let step = 8; step > 0; step--) {
      const bg = mix(c.surface, color, amount * step / 8);
      if (allContrast(c["text-primary"], [bg], orgRules.textContrast) &&
          boundaries.every(boundary => contrastRatio(boundary, bg) >= orgRules.uiContrast)) return bg;
    }
    return c.surface;
  };
  c["primary-subtle"] = subtle(fill);
  c["accent-subtle"] = subtle(accent);

  c["button-primary-pressed"] = c["primary-pressed"];
  c["button-primary-pressed-text"] = foreground;
  c["toggle-on"] = c.primary;
  c["toggle-on-border"] = c["primary-border"];
  c["toggle-on-thumb"] = c["on-primary"];
  c["choice-checked"] = c.primary;
  c["choice-checked-indicator"] = c["on-primary"];

  c["accent-button"] = c.primary;
  c["accent-button-hover"] = c["primary-hover"];
  c["accent-button-pressed"] = c["primary-pressed"];
  c["on-accent-button"] = foreground;
  c["on-accent"] = foreground;

  // Tint pressed list rows slightly with the resolved club color.
  const rowText = [c["text-primary"], c["text-secondary"], c["text-muted"]];
  for (let step = 8; step > 0; step--) {
    const pressedRow = mix(c["surface-pressed"], fill, 0.08 * step / 8);
    if (rowText.every(text => meetsAA(text, pressedRow)) &&
        boundaries.every(boundary => contrastRatio(boundary, pressedRow) >= orgRules.uiContrast)) {
      c["surface-pressed"] = pressedRow;
      break;
    }
  }

  // Snackbar surfaces stay neutral; use a club color for Undo only if readable.
  const undo = [p, s].find(color =>
    color !== ELECTRIC &&
    meetsAA(color, c.snackbar) &&
    meetsAA(color, c["snackbar-action-pressed"]));
  if (undo) c["snackbar-action"] = undo;

  // Organization pressed tints are opaque and derived from the club's colors.
  const pressedFill = (seed: Hex, tint: Hex, prefixes: string[], avoid: Hex[]) => {
    const target = mode === "light" ? BLACK : WHITE;
    const start = mode === "light" ? 16 : 22;
    for (let step = start; step >= 2; step--) {
      const bg = mix(c.surface, tint, step / 100);
      if (avoid.includes(bg)) continue;
      let text: Hex | null = null;
      for (let shift = 0; shift <= 20; shift++) {
        const candidate = mix(seed, target, shift / 20);
        if (meetsAA(candidate, bg)) { text = candidate; break; }
      }
      if (text === null) continue;
      if (contrastRatio(c["focus-ring"], bg) < orgRules.uiContrast) continue;
      if (contrastRatio(c["text-muted"], bg) < orgRules.textContrast) continue;
      const border = contrastRatio(seed, bg) >= orgRules.uiContrast ? seed : text;
      for (const prefix of prefixes) {
        (c as Record<string, Hex>)[prefix] = bg;
        (c as Record<string, Hex>)[prefix + "-text"] = text;
        (c as Record<string, Hex>)[prefix + "-icon"] = text;
        const borderKey = prefix + "-border";
        if (borderKey in c) (c as Record<string, Hex>)[borderKey] = border;
      }
      return;
    }
    // The complete base-theme pair is a safe fallback.
    for (const prefix of prefixes) {
      for (const suffix of ["", "-text", "-icon", "-border"]) {
        const key = prefix + suffix;
        if (key in c) {
          const fallback = (raw.themes[mode].colors as Record<string, Hex>)[key];
          if (fallback !== undefined) (c as Record<string, Hex>)[key] = fallback;
        }
      }
    }
  };
  pressedFill(fill, fill, ["primary-subtle-pressed", "chip-primary-pressed"], [c["primary-subtle"]]);
  pressedFill(c.accent, c.accent, ["accent-subtle-pressed"], [c["accent-subtle"]]);
  c["link-pressed"] = c["primary-subtle-pressed"];
  c["link-pressed-text"] = c["primary-subtle-pressed-text"];
  c["link-pressed-icon"] = c["primary-subtle-pressed-icon"];
  c["list-row-pressed"] = c["surface-pressed"];

  if (c["brand-surface"] !== raw.themes[mode].colors["brand-surface"]) {
    // Keep the club's branded header, darkening it only if needed for the fixed focus ring.
    const originalBrand = c["brand-surface"];
    for (let step = 0; step <= 20; step++) {
      const candidate = mix(originalBrand, BLACK, step / 20);
      if (contrastRatio(c["focus-ring"], candidate) >= orgRules.uiContrast) {
        c["brand-surface"] = candidate;
        break;
      }
    }
    const brand = c["brand-surface"];
    const brandFill = (amount: number, distinct: Hex[]): Hex => {
      for (let step = 20; step > 0; step--) {
        const candidate = mix(brand, WHITE, amount * step / 20);
        if (!distinct.includes(candidate) &&
            meetsAA(WHITE, candidate) &&
            contrastRatio(c["focus-ring"], candidate) >= orgRules.uiContrast) return candidate;
      }
      for (let step = 20; step > 0; step--) {
        const candidate = mix(brand, BLACK, amount * step / 20);
        if (!distinct.includes(candidate) && meetsAA(WHITE, candidate) &&
            contrastRatio(c["focus-ring"], candidate) >= orgRules.uiContrast) return candidate;
      }
      return brand;
    };
    c["brand-control"] = brandFill(0.06, [brand]);
    c["brand-control-pressed"] = brandFill(0.16, [brand, c["brand-control"]]);
    c["brand-surface-pressed"] = brandFill(0.10, [brand]);
    c["brand-control-text"] = WHITE;
    c["brand-control-pressed-text"] = WHITE;
    c["brand-control-pressed-icon"] = WHITE;
    c["brand-control-pressed-border"] = WHITE;
    c["brand-surface-pressed-text"] = WHITE;
    c["brand-surface-pressed-icon"] = WHITE;
    c["brand-surface-pressed-secondary"] = WHITE;
  }

  // Marker and chip colors retain their fixed neutral, warning, and information meanings.

  return {
    ...base,
    requestedMode: mode,
    org: { primary: p, secondary: s, rule, primaryFallback, accentFallback, warnings }
  };
}

/** Web CSS variables. Owner themes never emit organization overrides. */
export function themeToCSSVars(t: Theme): Record<string, string> {
  const out: Record<string, string> = {};
  if (t.name === "owner") return out;
  for (const [k, v] of Object.entries(t.colors)) out["--org-" + k] = v;
  for (const [k, v] of Object.entries(t.elevation)) out["--org-elevation-" + k] = shadowToCSS(v);
  return out;
}
export interface ThemeElement {
  style: {
    setProperty(name: string, value: string): void;
    removeProperty(name: string): unknown;
  };
  setAttribute(name: string, value: string): void;
}
export function applyWebTheme(element: ThemeElement, t: Theme): void {
  element.setAttribute("data-theme", t.name);
  const vars = themeToCSSVars(t);
  const keys = [
    ...Object.keys(raw.themes.light.colors).map(k => "--org-" + k),
    ...Object.keys(raw.themes.light.elevation).map(k => "--org-elevation-" + k)
  ];
  for (const k of keys) {
    const v = vars[k];
    if (v === undefined) element.style.removeProperty(k);
    else element.style.setProperty(k, v);
  }
}
export function clearWebOrgTheme(element: ThemeElement, t: ThemeName = defaultMode): void {
  applyWebTheme(element, { ...getTheme(t), name: "owner" });
  element.setAttribute("data-theme", t);
}

export function shadowToCSS(s: ShadowToken): string {
  if (!s.opacity) return "none";
  const [r, g, b] = rgb(s.color);
  return s.offsetX + "px " + s.offsetY + "px " + s.blur + "px " + s.spread + "px rgba(" + r + ", " + g + ", " + b + ", " + s.opacity + ")";
}

/** Native fonts are embedded with expo-font (ADR 0023); named faces omit fontWeight. */
export function nativeTextStyle(role: TypeRole, t: Theme = theme) {
  const v = t.typography[role];
  return {
    fontFamily: v.nativeFont,
    fontSize: v.mobile.size,
    lineHeight: v.mobile.lineHeight,
    letterSpacing: Math.round(v.mobile.size * v.letterSpacingEm * 1000) / 1000,
    textTransform: v.uppercase ? "uppercase" as const : "none" as const,
    ...(role === "mono" ? { fontVariant: ["tabular-nums" as const] } : {})
  };
}
export function webTextStyle(role: TypeRole, t: Theme = theme) {
  const v = t.typography[role];
  return {
    fontFamily: t.fonts[v.family].web.map(f => f.includes(" ") ? '"' + f + '"' : f).join(", "),
    fontSize: v.web.size / 16 + "rem",
    lineHeight: v.web.lineHeight / 16 + "rem",
    fontWeight: v.weight,
    letterSpacing: v.letterSpacingEm + "em",
    textTransform: v.uppercase ? "uppercase" as const : "none" as const
  };
}
export function nativeShadow(level: ElevationRole, t: Theme = theme) {
  const s = t.elevation[level];
  return {
    shadowColor: s.color,
    shadowOffset: { width: s.offsetX, height: s.offsetY },
    shadowOpacity: s.opacity,
    shadowRadius: s.blur / 2,
    elevation: s.elevation
  };
}
export function getBreakpoint(width: number): Breakpoint {
  if (width >= raw.breakpoints.wide) return "wide";
  if (width >= raw.breakpoints.desktop) return "desktop";
  if (width >= raw.breakpoints.tablet) return "tablet";
  return "mobile";
}
export interface SafeInsets { top: number; bottom: number; left: number; right: number; }
/** Pass useSafeAreaInsets() from react-native-safe-area-context. Apply once, not on nested containers. */
export function nativeSafeAreaPadding(insets: SafeInsets, screenWidth = 0) {
  const margin = raw.grid[getBreakpoint(screenWidth)].margin;
  return {
    paddingTop: insets.top,
    paddingBottom: insets.bottom + raw.size["safe-area-padding"],
    paddingLeft: insets.left + margin,
    paddingRight: insets.right + margin
  };
}
export function nativeTouchTarget() {
  return { minWidth: raw.size["touch-target-min"], minHeight: raw.size["touch-target-min"] };
}

/** Serializable derived values returned by the workspace branding API. */
export function toApiTheme(t: OrgTheme) {
  return {
    algorithm_version: orgRules.algorithmVersion,
    requested_mode: t.requestedMode,
    effective_mode: t.mode,
    rule: t.org.rule,
    primary_hex: t.colors.primary,
    primary_hover_hex: t.colors["primary-hover"],
    primary_pressed_hex: t.colors["primary-pressed"],
    primary_border_hex: t.colors["primary-border"],
    on_primary_hex: t.colors["on-primary"],
    accent_hex: t.colors.accent,
    on_accent_hex: t.colors["on-accent"],
    link_hex: t.colors.link,
    focus_ring_hex: t.colors["focus-ring"],
    background_hex: t.colors.bg,
    surface_hex: t.colors.surface,
    surface_raised_hex: t.colors["surface-raised"],
    brand_surface_hex: t.colors["brand-surface"],
    on_brand_surface_hex: t.colors["on-brand-surface"],
    primary_fallback: t.org.primaryFallback,
    accent_fallback: t.org.accentFallback,
    contrast_ratio: Math.floor(contrastRatio(t.colors.primary, t.colors["on-primary"]) * 100) / 100,
    warnings: [...t.org.warnings],
    /** Resolved parent-app component colors; keys match the corresponding color token names. */
    component_colors: Object.fromEntries(
      componentColorRoles.map(role => [role, t.colors[role]])
    ) as Record<ComponentColorRole, Hex>
  };
}

const componentColorRoles = [
  "button-primary-pressed", "button-primary-pressed-text",
  "button-primary-disabled", "button-primary-disabled-text",
  "surface-hover", "surface-pressed", "surface-pressed-text",
  "surface-disabled", "surface-disabled-text",
  "accent-button", "accent-button-hover", "accent-button-pressed", "on-accent-button",
  "chip-not-going", "chip-not-going-pressed", "chip-not-going-text",
  "chip-not-going-border", "chip-not-going-icon",
  "marker-time-changed", "marker-time-changed-text", "marker-time-changed-border",
  "marker-time-changed-highlight",
  "marker-updated", "marker-updated-text", "marker-updated-border",
  "snackbar", "snackbar-text", "snackbar-hint", "snackbar-action",
  "snackbar-action-pressed", "snackbar-border",
  "badge", "badge-text", "badge-ring", "badge-ring-surface",
  "border-subtle",
  "border-control",
  "border-control-hover",
  "border-control-focus",
  "border-control-error",
  "border-control-disabled",
  "input-border",
  "checkbox-border",
  "radio-border",
  "toggle-off",
  "toggle-off-border",
  "toggle-off-thumb",
  "toggle-off-hover",
  "toggle-on",
  "toggle-on-border",
  "toggle-on-thumb",
  "choice-checked",
  "choice-checked-indicator",
  "toggle-disabled",
  "toggle-disabled-thumb",
  "primary-subtle-pressed",
  "primary-subtle-pressed-text",
  "primary-subtle-pressed-icon",
  "primary-subtle-pressed-border",
  "accent-subtle-pressed",
  "accent-subtle-pressed-text",
  "accent-subtle-pressed-icon",
  "accent-subtle-pressed-border",
  "button-neutral-pressed",
  "button-neutral-pressed-text",
  "button-neutral-pressed-icon",
  "button-neutral-pressed-border",
  "link-pressed",
  "link-pressed-text",
  "link-pressed-icon",
  "chip-going-pressed",
  "chip-going-pressed-text",
  "chip-going-pressed-icon",
  "chip-going-pressed-border",
  "chip-primary-pressed",
  "chip-primary-pressed-text",
  "chip-primary-pressed-icon",
  "chip-primary-pressed-border",
  "chip-warning-pressed",
  "chip-warning-pressed-text",
  "chip-warning-pressed-icon",
  "chip-warning-pressed-border",
  "chip-danger-pressed",
  "chip-danger-pressed-text",
  "chip-danger-pressed-icon",
  "chip-danger-pressed-border",
  "chip-info-pressed",
  "chip-info-pressed-text",
  "chip-info-pressed-icon",
  "chip-info-pressed-border",
  "segment-pressed",
  "segment-pressed-text",
  "segment-pressed-icon",
  "tab-pressed",
  "tab-pressed-text",
  "tab-pressed-icon",
  "list-row-pressed",
  "list-row-pressed-text",
  "list-row-pressed-icon",
  "brand-surface-pressed",
  "brand-surface-pressed-text",
  "brand-surface-pressed-icon",
  "brand-control",
  "brand-control-text",
  "brand-control-pressed",
  "brand-control-pressed-text",
  "brand-control-pressed-icon",
  "brand-control-pressed-border",
  "list-row-pressed-secondary",
  "list-row-pressed-muted",
  "brand-surface-pressed-secondary"
] as const;
export type ComponentColorRole = typeof componentColorRoles[number];


/** Starting values, tuned in testing; owned by Interaction Designer. */
export const motion = raw.motion;
export type MotionDuration = keyof typeof raw.motion.duration;
export type MotionEasing = keyof typeof raw.motion.easing;
export type MotionSpring = keyof typeof raw.motion.spring;

export const motionBezier = raw.motion.easing;

/**
 * Pass the react-native-reanimated module from the mobile app.
 * Keeping the dependency injected lets web and server import this file unchanged.
 */
export function createReanimatedMotion<E, R = string>(lib: {
  Easing: {
    bezier(x1: number, y1: number, x2: number, y2: number): E;
  };
  ReduceMotion: { System: R; Never: R };
}) {
  const curve = (name: MotionEasing): E => {
    const [a, b, c, d] = raw.motion.easing[name];
    return lib.Easing.bezier(a as number, b as number, c as number, d as number);
  };
  return {
    /** withTiming config for movement. Reduced movement jumps to its end value. */
    timing(duration: MotionDuration = "standard", easing: MotionEasing = "standard", reducedMotion = false) {
      return {
        duration: reducedMotion ? 0 : raw.motion.duration[duration as keyof typeof raw.motion.duration],
        easing: curve(easing),
        reduceMotion: lib.ReduceMotion.System
      };
    },
    /** withTiming config for opacity-only crossfades, which remain under reduced motion. */
    fade(duration: MotionDuration = "standard", easing: MotionEasing = "standard", reducedMotion = false) {
      return {
        duration: reducedMotion ? raw.motion.reduced.crossfade : raw.motion.duration[duration as keyof typeof raw.motion.duration],
        easing: curve(easing),
        reduceMotion: reducedMotion ? lib.ReduceMotion.Never : lib.ReduceMotion.System
      };
    },
    /** withSpring config. With reduced motion, use an opacity crossfade and set the value immediately. */
    spring(name: MotionSpring, reducedMotion = false) {
      const s = raw.motion.spring[name];
      return {
        duration: reducedMotion ? 0 : s.duration,
        dampingRatio: s.dampingRatio,
        reduceMotion: lib.ReduceMotion.System
      };
    }
  };
}

/** Press feedback is an opaque color change plus scale. With reduced motion, only the color changes. */
export function motionPressState(kind: "button" | "card", pressed: boolean, reducedMotion = false, _filledButton = true): { scale: number } {
  return { scale: !pressed || reducedMotion ? 1 : raw.motion.press.scale[kind] };
}

export function sheetScrim(t: Theme = theme) {
  return {
    color: t.colors["sheet-scrim-color"],
    opacity: t.name === "owner" ? raw.scrim.owner : raw.scrim[t.name],
    combined: t.colors.overlay
  };
}
