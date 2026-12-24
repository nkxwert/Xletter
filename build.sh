set -e
node verify-search.cjs
node_modules/.bin/esbuild app.jsx --loader:.html=text --bundle --minify --loader:.js=jsx --jsx=automatic --outfile=web/app.js
node check-asset.cjs
