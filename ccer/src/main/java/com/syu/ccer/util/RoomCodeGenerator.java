
package com.syu.ccer.util;

import java.security.SecureRandom;

public class RoomCodeGenerator {

    private static final SecureRandom random = new SecureRandom();

    public static String generate() {
        int number = random.nextInt(900000) + 100000;
        return String.valueOf(number);
    }
}
