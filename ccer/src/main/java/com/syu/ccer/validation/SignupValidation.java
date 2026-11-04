package com.syu.ccer.validation;

import java.util.regex.Pattern;

public class SignupValidation {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
        "^[a-zA-Z0-9_%+-]+(?:\\.[a-zA-Z0-9_%+-]+)*@[a-zA-Z0-9-]+(?:\\.[a-zA-Z0-9-]+)*\\.[a-zA-Z]{2,}$"
    );

    private static final Pattern PASSWORD_CHAR_PATTERN = Pattern.compile(
        "^[\\x21-\\x7E]+$"
    );

    private static final Pattern UPPERCASE = Pattern.compile("[A-Z]");
    private static final Pattern LOWERCASE = Pattern.compile("[a-z]");
    private static final Pattern NUMBER = Pattern.compile("[0-9]");
    private static final Pattern SPECIAL = Pattern.compile("[!\"#$%&'()*+,\\-./:;<=>?@\\[\\\\\\]^_`{|}~]");

    public static boolean validateEmail(String email) {
        if (email == null || email.trim().isEmpty()) {
            return false;
        }
        return EMAIL_PATTERN.matcher(email.trim()).matches();
    }
    public static boolean validatePassword(String password) {
        if (password == null || password.length() < 8 || password.length() > 20) {
            return false;
        }
        if (!PASSWORD_CHAR_PATTERN.matcher(password).matches()) {
            return false;
        }
        int count = 0;

        if (UPPERCASE.matcher(password).find()) count++;
        if (LOWERCASE.matcher(password).find()) count++;
        if (NUMBER.matcher(password).find()) count++;
        if (SPECIAL.matcher(password).find()) count++;

        return count >= 2;
    }

}