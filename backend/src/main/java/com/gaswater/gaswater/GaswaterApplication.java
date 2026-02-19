package com.gaswater.gaswater;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

@SpringBootApplication
@EnableJpaAuditing
public class GaswaterApplication {

	public static void main(String[] args) {
		SpringApplication.run(GaswaterApplication.class, args);
	}

}
