# Configuration file for Google Project IDX
# For details, visit: https://developers.google.com/idx/guides/customize-idx-env

{ pkgs, ... }: {
  # Which nixpkgs channel to use
  channel = "stable-23.11";

  # Packages to install in the workspace environment
  packages = [
    pkgs.nodejs_20
  ];

  # Sets environment variables in the workspace automatically
  env = {
    POS_API_KEY = "vermar-pos-secret-key-2026";
    JWT_SECRET = "clave_secreta_maestra_para_los_tokens_de_los_cajeros_vermar_2026";
    PORT = "3000";
    SAP_SERVER_URL = "http://localhost:3000/b1s/v1";
    SAP_USER = "manager";
    SAP_PASSWORD = "pruebas";
    SAP_COMPANY = "DB_VERMAR_TEST";
  };

  idx = {
    # Extensions installed in Project IDX
    extensions = [];

    # Previews configuration
    previews = {
      enable = true;
      previews = {
        web = {
          command = ["npm" "run" "dev"];
          manager = "web";
          env = {
            PORT = "$PORT";
          };
        };
      };
    };

    # Workspace lifecycle hooks
    workspace = {
      onCreate = {
        npm-install = "npm install";
      };
      onStart = {
        # Commands to run on workspace startup
      };
    };
  };
}
