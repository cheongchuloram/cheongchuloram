package com.syu.ccer;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication
public class CcerApplication {

	public static void main(String[] args) {
		SpringApplication.run(CcerApplication.class, args);
	}

}
