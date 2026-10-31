/**
 * Delivery Zone Configuration & Pincode Validator for Tussuto
 * Currently operative exclusively in Mathura and Agra.
 * Expanding to other cities soon.
 */

export const OPERATIVE_CITIES = [
  {
    name: 'Mathura',
    region: 'Mathura & Vrindavan District',
    pincodePrefixes: ['281'],
    samplePincode: '281001'
  },
  {
    name: 'Agra',
    region: 'Agra Urban & Greater Agra Region',
    pincodePrefixes: ['282', '283'],
    samplePincode: '282001'
  }
];

/**
 * Checks if a 6-digit Indian PIN code is in a serviceable zone.
 * @param {string} pincode 
 * @returns {{ serviceable: boolean, city: string|null, region: string|null, message: string }}
 */
export const checkPincodeServiceable = (pincode) => {
  if (!pincode || typeof pincode !== 'string') {
    return {
      serviceable: false,
      city: null,
      region: null,
      message: 'Please enter a 6-digit PIN code.'
    };
  }

  const cleanPin = pincode.trim().replace(/\D/g, '');

  if (cleanPin.length !== 6) {
    return {
      serviceable: false,
      city: null,
      region: null,
      message: 'Please enter a valid 6-digit Indian PIN code.'
    };
  }

  const prefix = cleanPin.substring(0, 3);

  if (prefix === '281') {
    return {
      serviceable: true,
      city: 'Mathura',
      region: 'Mathura & Vrindavan',
      message: '✅ Express delivery & doorstep custom fitting available in Mathura & Vrindavan (24-48 hrs)!'
    };
  }

  if (prefix === '282') {
    return {
      serviceable: true,
      city: 'Agra',
      region: 'Agra Urban',
      message: '✅ Express delivery & doorstep custom fitting available in Agra City (24-48 hrs)!'
    };
  }

  if (prefix === '283') {
    return {
      serviceable: true,
      city: 'Agra',
      region: 'Greater Agra Region',
      message: '✅ Express delivery & doorstep custom fitting available in Greater Agra Region (24-48 hrs)!'
    };
  }

  return {
    serviceable: false,
    city: null,
    region: null,
    message: '❌ Currently, Tussuto operates exclusively in Mathura and Agra (PIN codes starting with 281, 282, 283). We are expanding to your city soon!'
  };
};

/**
 * Quick boolean check if a pincode is serviceable.
 */
export const isServiceablePincode = (pincode) => {
  return checkPincodeServiceable(pincode).serviceable;
};
