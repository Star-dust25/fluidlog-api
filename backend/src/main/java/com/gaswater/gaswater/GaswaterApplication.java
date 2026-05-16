package com.gaswater.gaswater;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import jakarta.annotation.PostConstruct;
import java.util.TimeZone;


@SpringBootApplication
@EnableJpaAuditing
public class GaswaterApplication {


	@PostConstruct
	public void init() {
		TimeZone.setDefault(TimeZone.getTimeZone("America/Lima"));
	}

	public static void main(String[] args) {

		SpringApplication.run(GaswaterApplication.class, args);
	}

}
