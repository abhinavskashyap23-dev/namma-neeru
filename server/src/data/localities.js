// Approximate centre points, used only to estimate tanker travel distance.
export const LOCALITIES = [
  ['Banashankari', 12.9255, 77.5468],
  ['Basavanagudi', 12.9422, 77.5738],
  ['Bellandur', 12.9304, 77.6784],
  ['BTM Layout', 12.9166, 77.6101],
  ['CV Raman Nagar', 12.9855, 77.6639],
  ['Electronic City', 12.8452, 77.6602],
  ['Hebbal', 13.0358, 77.597],
  ['HSR Layout', 12.9121, 77.6446],
  ['Indiranagar', 12.9784, 77.6408],
  ['Jayanagar', 12.9308, 77.5838],
  ['JP Nagar', 12.9063, 77.5857],
  ['Kengeri', 12.9177, 77.4838],
  ['Koramangala', 12.9352, 77.6245],
  ['KR Puram', 13.0075, 77.6959],
  ['Mahadevapura', 12.9915, 77.6974],
  ['Malleshwaram', 13.0031, 77.5643],
  ['Marathahalli', 12.9569, 77.7011],
  ['Peenya', 13.0285, 77.5197],
  ['Rajajinagar', 12.9982, 77.553],
  ['RR Nagar', 12.9274, 77.5156],
  ['Sarjapur Road', 12.901, 77.687],
  ['Varthur', 12.9389, 77.7412],
  ['Whitefield', 12.9698, 77.75],
  ['Yelahanka', 13.1007, 77.5963],
].map(([name, lat, lng]) => ({ name, lat, lng }));

export const LOCALITY_NAMES = LOCALITIES.map((l) => l.name);
