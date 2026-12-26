// =========================================================
// INDIA STATES & UTs LIST (28 States + 8 UTs)
// Provides searchable <datalist id="india-states-list">
// =========================================================
window.INDIA_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi (NCT)",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

window.ensureIndiaStatesDatalist = function () {
  let dl = document.getElementById("india-states-list");
  if (!dl) {
    dl = document.createElement("datalist");
    dl.id = "india-states-list";
    dl.innerHTML = window.INDIA_STATES.map((s) => `<option value="${s}"></option>`).join("");
    document.body.appendChild(dl);
  }
  return dl;
};
