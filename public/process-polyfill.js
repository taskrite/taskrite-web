window.process = {
  env: { NODE_ENV: "production" },
  version: "",
  nextTick: function (fn) {
    setTimeout(fn, 0);
  },
};
